---
description: Retoma o PixScale Web de onde parou e propõe o próximo item
argument-hint: "[item ou sprint específico, opcional]"
---

Retome o projeto de onde ele parou. Responda em português.

## 1. Recupere o contexto

- Leia `docs/PROGRESSO.md` e encontre a sprint em andamento e o primeiro item não marcado.
- Leia em `docs/especificacao-front.md` só as seções ligadas a esse item.
- Rode `git fetch --all`, `git status`, `git branch --show-current` e `git log --oneline -5`.
- Compare a branch base do `PROGRESSO.md` local com a remota (`origin/<branch base>`).
  Item só conta como entregue se estiver na remota.
- Rode lint e testes do serviço ligado ao item.

## 2. Mostre onde estamos

Em poucas linhas:

- Sprint atual e o que já foi entregue nela.
- Branch atual e arquivos alterados sem commit. Se houver, pergunte o que fazer antes de seguir.
- Falhas de lint ou de teste, com a correção proposta.
- Diferenças entre o `PROGRESSO.md` e o que existe de fato no código.

## 3. Proponha o próximo item

Se o Adalto indicou um item ou sprint, use-o: $ARGUMENTS

Caso contrário, use o primeiro item não marcado. Escreva:

- O que será feito e o que fica de fora.
- Arquivos que serão criados ou alterados.
- Decisões e alternativas descartadas, com o motivo.
- Testes que provam que ficou pronto.
- Nome da branch.
- Dúvidas que o Adalto precisa responder.

## 4. Espere a aprovação

Não escreva código antes de o Adalto aprovar ou ajustar. Depois de aprovado:

1. Crie a branch a partir da branch base e implemente só aquele item.
2. Rode lint e testes do serviço.
3. Rode a revisão com o subagente `revisor` e trate o que ele apontar.
4. Mostre um resumo curto, o que testar à mão (no front: o que abrir no navegador) e a mensagem de commit sugerida.
5. Marque o item no `PROGRESSO.md` só depois que o Adalto confirmar que testou.