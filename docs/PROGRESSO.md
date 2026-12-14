# Progresso — PixScale Web

Plano completo: `docs/especificacao-front.md` (seção 10).

Legenda: ✅ concluída · 🔄 em andamento · ⏳ não iniciada

Uma sprint só está ✅ quando todos os itens estão marcados, o roteiro manual foi feito
e o merge na branch base foi enviado ao GitHub (push).

Branch base desta fase: `feat/pixscale-web` (criada a partir da `main`).
As branches de cada item saem dela e voltam para ela por PR.

---

## ⏳ Sprint 1 — Backend para o front

Preparação
- [ ] Lint limpo nos 3 serviços (`npm run lint` em cada um), num PR só de lint, sem mudar comportamento
- [ ] Atualizar os testes do worker para o retorno novo do `PostgresAccountRepository` (8 testes falhando)
- [ ] CI no GitHub Actions rodando lint e testes dos 3 serviços (ver a branch `feature/CI`, que não entrou na `main`)

Seção 2 da especificação
- [ ] 2.1 Coluna `password_hash`, hash com `scrypt` e seed com 2 usuários de demonstração
- [ ] 2.2 `POST /auth/login` emitindo o JWT
- [ ] 2.3 `JwtGuard` anexa as claims; `POST /payments` responde 403 para conta de outro usuário
- [ ] 2.4 Worker registra Pix com `FAILED` e `failure_reason`
- [ ] 2.5 `GET /payments/:idempotency_key`, `GET /accounts/me`, `GET /accounts/me/transactions`
- [ ] 2.6 CORS liberado só para `FRONT_ORIGIN`
- [ ] 2.7 `.env.example` com as variáveis novas

Roteiro manual (curl ou arquivo `.http`)
- [ ] Login com a conta 1 devolve token; senha errada devolve 401
- [ ] Pix da conta 1 para a conta 2 termina `APPROVED` no `GET /payments/:key`
- [ ] Pix maior que o saldo termina `FAILED` com `INSUFFICIENT_BALANCE`
- [ ] Pix com origem na conta 2 usando o token da conta 1 devolve 403
- [ ] Saldo e extrato das duas contas batem com os Pix feitos

## ⏳ Sprint 2 — Setup do front e login

- [ ] Projeto `pixscale-web` (React + Vite + TypeScript), ESLint e Vitest
- [ ] `pixscale-web` incluído no CI
- [ ] `api/client.ts`: URL base, token no header, 401 limpa o token
- [ ] `auth/`: guardar e ler o token no `sessionStorage`; rota protegida
- [ ] Tela `/login`
- [ ] Início provisório: "Olá, nome" e botão "Sair"

Roteiro manual no navegador
- [ ] Login certo entra; login errado mostra a mensagem
- [ ] Abrir `/` sem login manda para `/login`
- [ ] "Sair" volta para `/login` e `/` deixa de abrir

## ⏳ Sprint 3 — Enviar Pix

- [ ] `utils/money.ts` com testes
- [ ] `utils/fingerprint.ts` e mapa de motivos em português
- [ ] Tela `/pix/novo` com validações, botão bloqueado e "Tentar de novo" com a mesma chave

Roteiro manual no navegador
- [ ] Pix válido vai para a tela de status
- [ ] Valor inválido, conta inválida e conta própria são barrados na tela
- [ ] Pix acima do limite mostra o motivo em português
- [ ] Com o gateway desligado, aparece a mensagem de erro e o "Tentar de novo"

## ⏳ Sprint 4 — Status e extrato

- [ ] Tela `/pix/:idempotency_key` com consulta a cada 2 s e limite de 30 s
- [ ] Início completo: saldo, limite e extrato

Roteiro manual no navegador
- [ ] Pix aprovado aparece como "Pix enviado" e no extrato das duas contas
- [ ] Pix sem saldo aparece com o motivo
- [ ] O saldo do início muda depois de um Pix aprovado

## ⏳ Sprint 5 — Documentação do projeto

- [ ] README atualizado com o front e como rodar tudo
- [ ] Documentação de arquitetura e conceitos

---

## Pendências e decisões em aberto

- **2.4, Pix para conta inexistente:** a transação só é inserida se as duas contas existem.
  Decidir entre aceitar `destination_account_id` nulo ou registrar o motivo de outro jeito.
- **Consultas lendo a tabela do worker:** o gateway passa a ler `transactions`, que é escrita pelo worker.
  Mais simples agora, mas junta os dois serviços no mesmo esquema.
- **Valor como número no `POST /payments`:** o contrato atual usa número com casas decimais.
  O front converte com cuidado, mas o ideal seria o backend receber centavos inteiros.