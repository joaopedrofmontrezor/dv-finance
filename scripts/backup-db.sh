#!/usr/bin/env bash
#
# Backup do banco: dump -> conferência -> criptografia (age) -> bucket privado
# no Backblaze B2 -> apaga as cópias antigas. Quem roda é o workflow
# .github/workflows/backup.yml. Configuração e restauração: docs/DEPLOY.md, "Backup".
#
# Variáveis:
#   BACKUP_DATABASE_URL    conexão direta (sem pooler), com o usuário só de leitura
#   BACKUP_AGE_RECIPIENT   chave pública do age (age1...)
#   B2_ENDPOINT            ex.: https://s3.us-west-004.backblazeb2.com
#   B2_BUCKET              nome do bucket
#   B2_KEY_ID              keyID da chave de aplicação
#   B2_APPLICATION_KEY     a chave de aplicação
#   BACKUP_KEEP            cópias a manter (padrão: 90)
#
# O repositório é público, então este log também é: nada de host, tamanho ou
# contagem de linhas na saída.

set -euo pipefail

# Tem que ser da mesma versão do Postgres do Neon, ou mais nova.
readonly POSTGRES_IMAGE="postgres:18-alpine"
readonly PREFIX="dv-finance-"
readonly KEEP="${BACKUP_KEEP:-90}"

fail() {
  echo "[backup] $1" >&2
  exit 1
}

for name in BACKUP_DATABASE_URL BACKUP_AGE_RECIPIENT B2_ENDPOINT B2_BUCKET B2_KEY_ID B2_APPLICATION_KEY; do
  [[ -n "${!name:-}" ]] || fail "variável $name não definida"
done
[[ "$KEEP" =~ ^[1-9][0-9]*$ ]] || fail "BACKUP_KEEP precisa ser um inteiro maior que zero"

host="${BACKUP_DATABASE_URL##*@}"
host="${host%%[:/?]*}"
[[ "$host" != *-pooler* ]] || fail "use a conexão direta, sem -pooler no host"

export BACKUP_DATABASE_URL
export AWS_ACCESS_KEY_ID="$B2_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$B2_APPLICATION_KEY"
export AWS_ENDPOINT_URL_S3="$B2_ENDPOINT"
# A região faz parte do endpoint: s3.<região>.backblazeb2.com
region="${B2_ENDPOINT#*://s3.}"
export AWS_DEFAULT_REGION="${region%%.*}"
# Os checksums que o AWS CLI manda por padrão desde a 2.23 não são garantidos
# fora da AWS.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

umask 077
workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT

dump="$workdir/backup.dump"
encrypted="$workdir/backup.dump.age"
errors="$workdir/errors.txt"

# Mostra o erro do pg_dump/pg_restore sem o host nem os IPs do banco.
print_errors() {
  local text
  text="$(head -n 10 "$errors")"
  text="${text//"$host"/<host>}"
  sed -E 's/\(([0-9]{1,3}(\.[0-9]{1,3}){3}|[0-9a-fA-F:]*:[0-9a-fA-F:.]*)\)/(<ip>)/g' <<<"$text" >&2
}

echo "[backup] gerando o dump"
# Sessões e contadores de rate limit ficam de fora: só a estrutura vai. Quem
# restaura precisa apenas logar de novo.
# shellcheck disable=SC2016 # a variável é expandida dentro do contêiner
docker run --rm --quiet --env BACKUP_DATABASE_URL "$POSTGRES_IMAGE" sh -c '
  exec pg_dump --dbname="$BACKUP_DATABASE_URL" --format=custom --no-owner --no-acl \
    --exclude-table-data=public.session \
    --exclude-table-data=public.verification \
    --exclude-table-data=public.rate_limit \
    --exclude-table-data=public.api_token_rate_limits
' >"$dump" 2>"$errors" || {
  print_errors
  fail "falha no pg_dump"
}

echo "[backup] conferindo o dump"
# Lê o arquivo inteiro (o --list só leria o índice), então pega dump cortado.
docker run --rm --quiet --interactive "$POSTGRES_IMAGE" \
  pg_restore --file=/dev/null <"$dump" 2>"$errors" || {
  print_errors
  fail "o dump gerado está corrompido"
}

echo "[backup] criptografando"
age --recipient "$BACKUP_AGE_RECIPIENT" --output "$encrypted" "$dump"
rm -f "$dump"

key="${PREFIX}$(date -u +%Y%m%dT%H%M%SZ).dump.age"
echo "[backup] enviando $key"
aws s3api put-object --bucket "$B2_BUCKET" --key "$key" --body "$encrypted" >/dev/null

echo "[backup] aplicando a retenção (últimas $KEEP cópias)"
# O nome traz a data, então a ordem alfabética é a cronológica. Apaga pela
# versão: sem ela, o B2 só esconderia o arquivo, que continuaria ocupando espaço.
copies="$(aws s3api list-object-versions --bucket "$B2_BUCKET" --prefix "$PREFIX" \
  --query 'Versions[].[Key, VersionId]' --output text | sort -r)"
# Só apaga se a cópia nova aparecer na lista.
[[ "$copies" == "$key"$'\t'* ]] || fail "a cópia nova não apareceu no bucket; nada foi apagado"

removed=0
while IFS=$'\t' read -r old_key version_id; do
  [[ -n "$old_key" ]] || continue
  aws s3api delete-object --bucket "$B2_BUCKET" --key "$old_key" --version-id "$version_id" >/dev/null
  removed=$((removed + 1))
done < <(tail -n "+$((KEEP + 1))" <<<"$copies")

echo "[backup] concluído; cópias antigas apagadas: $removed"
