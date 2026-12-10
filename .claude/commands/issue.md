---
description: Começa a trabalhar em uma issue do GitHub seguindo o fluxo do projeto
argument-hint: <número da issue>
---

Vamos trabalhar na issue #$ARGUMENTS.

Siga o fluxo de trabalho do `CLAUDE.md`:

1. Rode `git status`. Se houver alterações pendentes, pare e me avise.
2. `git checkout main && git pull`.
3. `gh issue view $ARGUMENTS --comments` e leia a issue inteira, incluindo as dependências citadas.
4. Releia as seções relacionadas em `docs/SPEC.md` e explore o código existente.
5. Me apresente um **plano curto**: abordagem, arquivos a criar/alterar, dependências novas, migrações, nome da branch e dúvidas.

**Pare aqui e espere meu ok.**

Depois do ok: crie a branch, implemente só o escopo da issue, rode `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build`, e termine com a "Entrega final" no formato do `CLAUDE.md`. Não faça commit, push nem PR.
