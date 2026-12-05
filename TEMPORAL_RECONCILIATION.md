# Reconciliação temporal

Regra: **ela só vive o tempo em que podia agir.** Tempo em que o sistema estava fora do ar, sem cota ou sem cognição não é vivido pelo corpo dela.

## Três tipos de intervalo

| Intervalo | Como é tratado | Registro |
|---|---|---|
| Normal (até 10 min entre ticks) | vivido: fisiologia, atividades, mundo | nenhum |
| Sistema fora do ar (mais de 10 min sem tick; ex.: limite diário de leituras do D1) | `freezeOutage`: o relógio virtual dela não avança por esse tempo | `interrupcao`, `cause: 'sistema_fora_do_ar'`, minutos reais |
| Cognição indisponível (ticks rodando, nenhum modelo responde; ela ociosa) | `holdCognition`: `updatedAt` acompanha o tempo real e o corpo espera; `state.cognitiveHold` acumula os minutos congelados | `interrupcao` com a causa (código da falha) quando uma decisão volta a funcionar |

Uma atividade em andamento continua durante uma falha da cognição. Por exemplo, se ela está dormindo, o sono continua: o corpo não precisa da IA para isso. O congelamento só vale quando ela está **ociosa esperando decidir**, porque é aí que ela ficaria sem agência.

## O que aconteceu em 01/12

- O limite diário de leituras do D1 parou todos os ticks por 295 minutos. A varredura completa que o esgotou já foi corrigida, em 33ed00b.
- O congelamento por queda existia (a0fb618).
- Os colapsos anteriores (641 e 305 min) foram de cognição indisponível com ticks rodando. Esse caso não tinha proteção e passou a ter.

## Testes (tests/integrity.test.ts)

Matriz de **5 estados × 6 durações**:

- **Estados:**
  - ociosa e saudável;
  - com fome;
  - dormindo;
  - em atividade;
  - exausta.
- **Durações:** 6 min, 1 h, 6 h, 12 h, 24 h e 72 h.
- **Verificações para quedas acima de 10 min:**
  - o relógio virtual não avança;
  - a saúde não cai;
  - existe um registro `interrupcao` com a causa.
- **Verificação para quedas de 6 min:** são vividas normalmente.

Outros testes:
- `holdCognition` congela só quando ela está ociosa e há falhas;
- uma decisão que falha não "envelhece" o corpo;
- a interrupção é registrada ao voltar.

## Para o observador

`/api/integrity` lista as interrupções da janela com causa e minutos reais. O painel "Agora" mostra `cognicao_indisponivel` enquanto o congelamento estiver ativo.
