# DV Finance

App pessoal de finanças (PWA para iPhone) com registro automático das compras feitas com Apple Pay. A especificação completa está em [`docs/SPEC.md`](docs/SPEC.md).

## Pré-requisitos

- Node.js 24 LTS (versões mais novas costumam funcionar; a referência é a 24)
- pnpm 12.28.0 (`corepack enable` usa a versão fixada no `package.json`)

## Instalação

```bash
pnpm install
cp .env.example .env.local   # preencha as variáveis
pnpm dev                     # http://localhost:3000
```

## Comandos

| Comando             | Uso                                   |
| ------------------- | ------------------------------------- |
| `pnpm dev`          | servidor local                        |
| `pnpm build`        | build de produção                     |
| `pnpm start`        | sobe o build de produção              |
| `pnpm lint`         | ESLint                                |
| `pnpm typecheck`    | checagem de tipos (`tsc --noEmit`)    |
| `pnpm test`         | testes (Vitest)                       |
| `pnpm test:watch`   | testes em modo watch                  |
| `pnpm format`       | formata o código com Prettier         |
| `pnpm format:check` | confere a formatação sem alterar nada |
