# PixScale Web — Especificação Técnica v1.0

Front-end do PixScale e as mudanças de backend que ele exige.

Este documento é a fonte da verdade para o agente. Explicações de conceitos e da arquitetura
ficam para a documentação do projeto, escrita na última sprint.

---

## 1. Arquitetura com o front

```
Navegador
   │ pixscale-web (React, porta 5173)
   │ HTTP + JWT
   ▼
pixscale-gateway (porta 3000)
   ├── POST /auth/login ............ novo
   ├── POST /payments .............. já existe
   ├── GET  /payments/:key ......... novo (lê a tabela transactions)
   ├── GET  /accounts/me ........... novo
   └── GET  /accounts/me/transactions  novo
   │
   │ HTTP síncrono
   ▼
api-registration-limits (porta 3001)
   │
   ▼
Kafka (tópico pix-transactions) → pixscale-worker → PostgreSQL
```

Decisões:

- O front fala **só** com o `pixscale-gateway`. Nunca com a API de limites nem com o worker.
- O login de estudo fica no próprio gateway (não há serviço de autenticação separado).
- As consultas (status, saldo, extrato) são feitas pelo gateway lendo o PostgreSQL, que ele já
  acessa para a idempotência. Um serviço de consulta separado fica fora de escopo.
- O front não decide nada: toda regra de negócio continua no backend.

Fora de escopo nesta versão: layout caprichado, versão para celular, Next.js, deploy,
cadastro de usuários, troca de senha, refresh token.

---

## 2. Mudanças no backend

### 2.1 Usuários de demonstração e senha
- Nova coluna `users.password_hash`.
- Hash com `scrypt` do `node:crypto` (sem biblioteca nova), no formato `salt:hash`.
- Script de seed com 2 usuários, cada um com 1 conta (ex.: `100001-1` e `100002-2`, saldo 1000.00),
  para dar para mandar Pix de um para o outro.
- A senha dos usuários de demonstração vem de variável de ambiente (`DEMO_PASSWORD`), nunca fixa no código.

### 2.2 Login
- `POST /auth/login` no gateway, sem `JwtGuard`.
- Gera JWT HS256 com o mesmo `JWT_SECRET`, `JWT_ISSUER` e `JWT_AUDIENCE` que o `JwtGuard` já valida.
- Claims: `sub` (id do usuário), `account` (número da conta), `exp` (1 hora).

### 2.3 Dono da conta
- Hoje o `JwtGuard` só valida o token. Ele passa a anexar as claims ao request.
- `POST /payments`: se `origin_account_number` for diferente da claim `account`, responde **403**.
- As rotas `/accounts/me*` usam a conta do token, nunca um número vindo do front.

### 2.4 Registro de Pix que falhou
- Hoje, quando a liquidação falha no worker (saldo insuficiente, conta de destino inexistente),
  acontece `ROLLBACK` e nada fica registrado.
- O worker passa a gravar a transação com `status = 'FAILED'` e um motivo, **depois** do `ROLLBACK`,
  numa operação separada e também idempotente pela `idempotency_key`.
- Nova coluna `transactions.failure_reason` (`INSUFFICIENT_BALANCE`, `DESTINATION_NOT_FOUND`).
- Atenção: hoje a transação só é inserida se as duas contas existem (`CROSS JOIN`). Para registrar
  `DESTINATION_NOT_FOUND`, `destination_account_id` precisa aceitar nulo, ou o motivo é registrado
  de outro jeito. O agente propõe a solução antes de implementar.

### 2.5 Consultas
- `GET /payments/:idempotency_key` — status de um Pix do usuário logado.
- `GET /accounts/me` — dados da conta do usuário logado.
- `GET /accounts/me/transactions?limit=20` — últimos Pix enviados e recebidos.

### 2.6 CORS
- Liberado só para a origem em `FRONT_ORIGIN` (padrão `http://localhost:5173`).

### 2.7 Variáveis novas no `.env.example`
- `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE` (se ainda não estiverem), `DEMO_PASSWORD`, `FRONT_ORIGIN`.
- No `pixscale-web`: `VITE_API_URL` (padrão `http://localhost:3000`).

---

## 3. Contrato da API para o front

Valores em dinheiro:
- No **pedido** do `POST /payments`, `amount` continua número com até 2 casas (contrato atual).
- Nas **respostas**, valores vêm como **string** com 2 casas (`"150.00"`), como o PostgreSQL devolve
  `NUMERIC`. O front não faz conta com esses valores, só exibe.

### `POST /auth/login`
Pedido:
```json
{ "account_number": "100001-1", "password": "..." }
```
Respostas:
- `200` → `{ "access_token": "<jwt>", "expires_in": 3600, "account_number": "100001-1", "name": "Ana" }`
- `400` → payload inválido
- `401` → conta ou senha erradas (mesma mensagem para os dois casos)

### `POST /payments` (já existe)
Pedido (header `Authorization: Bearer <token>`):
```json
{
  "idempotency_key": "uuid-v4",
  "origin_account_number": "100001-1",
  "destination_account_number": "100002-2",
  "amount": 150.5,
  "device_fingerprint": "id-do-navegador"
}
```
Respostas:
- `202` → `{ "status": "PROCESSING", "idempotency_key": "..." }`
- `400` → validação (`message` é uma lista) **ou** regra de negócio (`{ "message": "...", "reason": "..." }`)
- `401` → token ausente, inválido ou expirado
- `403` → conta de origem não é do usuário
- `503` → dependência fora do ar (circuit breaker aberto)

### `GET /payments/:idempotency_key`
- `200` → `{ "idempotency_key": "...", "status": "PROCESSING" | "APPROVED" | "FAILED", "failure_reason": null | "...", "amount": "150.50", "destination_account_number": "100002-2", "created_at": "..." }`
- `PROCESSING` quando o gateway aceitou mas o worker ainda não gravou nada.
- `404` → a chave não existe ou não é de um Pix do usuário logado.

### `GET /accounts/me`
- `200` → `{ "account_number": "100001-1", "name": "Ana", "balance": "850.00", "daily_limit": "1000.00" }`

### `GET /accounts/me/transactions?limit=20`
- `200` → lista, do mais novo para o mais antigo:
```json
[{ "idempotency_key": "...", "direction": "SENT" | "RECEIVED", "counterpart_account_number": "100002-2",
   "amount": "150.50", "status": "APPROVED", "created_at": "..." }]
```

---

## 4. Stack do front

- React + Vite + TypeScript (versões estáveis no momento da criação).
- React Router para as páginas. É a **única** biblioteca de runtime extra permitida sem perguntar.
- `fetch` nativo. Sem Axios, sem Redux, sem biblioteca de formulário, sem framework de CSS.
- CSS simples, em arquivos `.css` por página.
- ESLint (o que vem no template do Vite) e Vitest + Testing Library.
- Gerenciador: npm, como os outros serviços.

---

## 5. Telas e fluxos

### `/login`
- Campos: número da conta e senha. Botão "Entrar".
- Sucesso → guarda o token e vai para `/`.
- `401` → "Conta ou senha inválidas." Outros erros → "Não foi possível entrar. Tente de novo."

### `/` (início) — protegida
- Nome, número da conta, saldo e limite diário (`GET /accounts/me`).
- Botão "Novo Pix" → `/pix/novo`.
- Extrato com os últimos 20 Pix (`GET /accounts/me/transactions`): data, enviado/recebido,
  conta, valor e status. Lista vazia → "Nenhum Pix ainda."
- Botão "Sair" → apaga o token e vai para `/login`.

### `/pix/novo` — protegida
- Campos: conta de destino e valor (o usuário digita `150,50` ou `150.50`).
- Validações na tela, antes de enviar: formato da conta (`123456-7`), valor maior que zero,
  no máximo 2 casas, conta de destino diferente da própria.
- Ao enviar: gera a `idempotency_key`, bloqueia o botão e mostra "Enviando...".
- `202` → vai para `/pix/:idempotency_key`.
- `400` de regra de negócio → mostra o motivo em português. `503` → "Serviço indisponível, tente em instantes."
- Se a resposta não chegar (erro de rede), o botão "Tentar de novo" reenvia **com a mesma chave**.

### `/pix/:idempotency_key` — protegida
- Mostra "Processando..." e consulta `GET /payments/:key` a cada 2 segundos.
- Para ao receber `APPROVED` ("Pix enviado") ou `FAILED` (motivo em português),
  ou depois de 30 segundos ("Ainda processando. Confira no extrato.").
- Botão "Voltar ao início".

### Em qualquer página protegida
- Sem token → `/login`.
- Qualquer `401` → apaga o token e vai para `/login`.

---

## 6. Estrutura de pastas do `pixscale-web`

```
pixscale-web/
├── src/
│   ├── api/            #