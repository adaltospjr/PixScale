# PixScale — instruções para agentes

Projeto de estudo: fluxo de Pix distribuído em NestJS, Kafka e PostgreSQL.
Fase atual: criar o front `pixscale-web` e as mudanças de backend que ele exige.

- Especificação desta fase: `docs/especificacao-front.md`
- Progresso: `docs/PROGRESSO.md`
- Para retomar o trabalho: comando `/continuar`
- Para revisar uma mudança: comando `/revisar` (usa o subagente `revisor`)

## Onde está cada coisa

| Pasta | O que é |
|---|---|
| `pixscale-gateway/` | Entrada HTTP: JWT, idempotência, circuit breaker, publica no Kafka (porta 3000) |
| `api-registration-limits/` | Regras de limite do Pix (porta 3001) |
| `pixscale-worker/` | Consome o Kafka e faz débito e crédito numa transação no PostgreSQL |
| `pixscale-web/` | Front em React (porta 5173), criado na Sprint 2 |
| `pix-scale/infra/database/schema.sql` | Esquema do banco, carregado pelo docker-compose |
| `docker-compose.yml` | PostgreSQL, Redis e Kafka locais |

## Comandos

- Infra local: `docker compose up -d` na raiz (precisa do `.env`, copiado de `.env.example`)
- Em cada serviço NestJS: `npm install`, `npm run start:dev`, `npm test`, `npm run lint`
- Todos os testes unitários, na raiz: `npm run test:unit`
- No front (a partir da Sprint 2): `npm run dev`, `npm test`, `npm run lint`

## Como trabalhar

- Uma tarefa por vez: um item do `PROGRESSO.md`, numa branch própria.
- Antes de implementar, proponha a especificação do item e espere a aprovação do Adalto.
- Implemente só o item aprovado. Nada de "aproveitar para arrumar" outra coisa no mesmo PR.
- Ao terminar: rode lint e testes do serviço que mudou e depois rode `/revisar`.
- Explique em linguagem simples o que foi feito e por quê, em poucas linhas.
- Commit, push, merge e PR só quando o Adalto pedir.

## Regras do backend

- Cada serviço segue as camadas que já existem: `domain/`, `application/` (casos de uso e portas)
  e `infra/` (HTTP, banco, Kafka). Caso de uso não importa nada de `infra/`.
- Infraestrutura nova entra como adaptador de uma porta (interface), como
  `application/ports/payment-idempotency.repository.interface.ts`.
- SQL sempre com parâmetros (`$1`, `$2`). Nunca montar SQL concatenando texto.
- Operações de dinheiro no worker continuam dentro de uma transação, com idempotência pela `idempotency_key`.
- Mudou o esquema do banco: atualize `schema.sql` e explique como aplicar num banco que já existe.
- Teste unitário para cada comportamento novo, incluindo os casos de erro.

## Regras do front

- Siga as seções 4 a 8 da especificação: stack, telas, pastas, regras e segurança.
- Nenhuma biblioteca nova além das listadas na seção 4 sem perguntar.
- Página não chama `fetch` direto; só `api/client.ts` monta o token e trata o 401.
- Um componente ou uma tela por tarefa.
- Ao terminar uma tela, diga ao Adalto o que abrir no navegador e o que ele deve ver.

## Segurança

- Nunca leia nem mostre o conteúdo de arquivos `.env`. Use os `.env.example`.
- Nenhum segredo, senha ou token no código, nos testes ou nos logs.
- `.claude/settings.local.json` é pessoal e não vai para o git.

## Git

- Branches: `feat/<assunto>` ou `fix/<assunto>`, saindo da branch base indicada no `PROGRESSO.md`.
- Commits em inglês, no padrão `feat:`, `fix:`, `chore:`, `test:`, `docs:`.
- Antes de marcar uma sprint como feita: `git fetch` e confira o merge na branch remota.

## Idioma

- Conversa e documentação: português.
- Código e commits: inglês. Mensagens que o usuário final vê (API e front): português.

## Erros que já aconteceram

<!-- Efeito catraca: cada erro vira uma regra aqui, um teste ou uma checagem. -->
- Um merge feito só na máquina local foi tratado como pronto. Confira sempre na branch remota.
- A base não passava no lint (146 problemas só no gateway). Erros de lint em arquivos fora do item
  ficam para o PR de lint da Sprint 1, não para o item atual.