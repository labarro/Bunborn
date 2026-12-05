# Execução de ações

Como uma decisão vira ações, e como cada ação termina. A taxonomia está em `shared/outcomes.ts`; a execução está em `worker/engine.ts`.

## Status de cada ação

Cada ação de uma decisão termina em exatamente um status:

| Status | Significado |
|---|---|
| `feita` | Executada; o efeito está no estado e nos registros. |
| `recusada` | Não executada. Leva um código (`erro_ferramenta.data.code`). |
| `adiada` | Espera o corpo ficar livre: uma atividade em andamento (começada por esta decisão ou antes, como dormir ou uma viagem) ocupa o corpo e termina dentro da validade do plano. Entra no plano. |
| `pendente` | Aceita, mas depende de um recurso indisponível agora (hoje, só a pintura). O motor tenta de novo. |
| `cancelada` | Estava no plano e foi substituída por uma nova decisão, expirou ou foi interrompida por ela. |

Cada etapa adiada ou pendente gera, quando se resolve, um registro `resultado_acao` com:
- `decisionId` e `index` (de que decisão e de que posição veio);
- `status` e `code`;
- a classificação do código.

## Categorias de recusa

Cada código pertence a **uma categoria** e tem **uma permanência**.

| Categoria | Exemplo | Quem causou |
|---|---|---|
| `decisao` | `sem_fome`, `nada_novo_para_observar` | escolha incompatível com o momento |
| `argumentos` | `acao_malformada`, `evidencia_inexistente` | o modelo saiu do contrato |
| `localizacao` | `lugar_inadequado`, `fora_de_casa` | lugar ou objeto inadequado |
| `conflito` | `atividade_em_andamento` | outra atividade ocupa o corpo |
| `limite` | `uma_pesquisa_por_ciclo` | limite do corpo ou do mundo |
| `disponibilidade` | `pintura_indisponivel`, `fonte_indisponivel` | **sistema**: recurso fora do ar agora |
| `infraestrutura` | `idioma_involuntario`, `cognicao_indisponivel` | **sistema**: falha técnica ou do modelo |
| `interna` | qualquer código desconhecido | **sistema**: bug a investigar, nunca culpa dela |

A permanência diz o que a recusa ensina:

- **`propriedade`**: um fato duradouro (a janela não oferece descanso).
  - Volta para ela como `aprendido`, com o número de vezes e a última.
- **`estado`**: depende do momento (corpo, canteiro, hora).
- **`temporaria`**: indisponível agora, sem dizer nada sobre o futuro.
  - Volta como `indisponivelAgora` só enquanto for recente.
  - Nunca vira "aprendizado".

Falhas do sistema aumentam a frustração em +1; recusas por escolha dela, em +4. Uma pintura que não sai por causa de um 503 não é um fracasso dela.

## Plano da decisão

Quando uma decisão tem várias ações do corpo (ir → beber → ir), a primeira começa e as seguintes ficam **adiadas** em `state.plan`. A cada tick, `runPlan()` funciona assim:

- Espera o corpo ficar livre e executa até 3 etapas por tick, na ordem.
- Uma etapa que falha é registrada (`resultado_acao` recusada) e o plano continua.
  - As etapas seguintes ainda podem fazer sentido.
- Um plano tem validade de **6 h** reais.
  - Depois disso, o que sobrou é cancelado com o código `plano_expirou`.
- Uma **nova decisão** com ações do corpo, ou `interromper`, substitui o plano.
  - As etapas canceladas ficam registradas como `substituido_por_nova_decisao`.
- Enquanto há plano, ela **não é chamada para decidir**.
  - A frequência de chamadas de IA não sobe.
  - O plano consome ticks, não cota.

Ações que não ocupam o corpo (memória, conversa) acontecem na hora.

A primeira homologação com modelos reais (04/12) mostrou que a regra original, que só adiava ações da mesma decisão, ainda recusava ações decididas durante uma atividade anterior:
- `diario` enquanto ela dormia, três vezes seguidas;
- `ir` enquanto pintava.

Agora uma ação assim também espera, desde que a atividade termine dentro de 6 h. `interromper` continua sendo o jeito de fazer agora.

`atividade` mantém a fila de atividades que já existia, e não é adiada a menos que uma etapa anterior da mesma decisão já esteja esperando.

## Pré-validação por contexto

O contexto leva o que cada objeto oferece (`objects[].oferece`), por exemplo:

```
janela_estudio → observar
cama → dormir, descansar
```

O contexto também leva `aprendido`, `indisponivelAgora` e `pinturasPendentes`. São fatos, não regras: ela continua livre para tentar.

## Pintura

- Só o Nemotron pinta (decisão do observador de 26/11).
- A chamada leva um **briefing compacto** (`paintBrief`):
  - identidade, o que ela sente, lugar, luz e obras recentes;
  - em revisões, os traços da versão anterior.
  - O briefing fica abaixo de 6 000 caracteres; antes eram cerca de 50 KB.
- Se o pintor está indisponível (503, circuit breaker aberto, timeout de 75 s):
  - a obra fica `pendente` em `state.pendingPaintings` (no máximo 3);
  - novas tentativas depois de 10, 30, 120 e 360 minutos;
  - **no máximo uma tentativa por tick**, e só quando ela já seria chamada;
  - depois de 4 falhas ou 24 h, a pendência termina com um `resultado_acao` recusado.

## Anotação de integridade

Diário, memória ou conversa escritos **na mesma decisão** de uma ação que ainda não se resolveu (adiada, pendente, recusada) recebem `data.integridade`:
- `escritoAntesDoResultado`;
- `decisionId`;
- os resultados reais de cada ação.

O texto dela nunca é reescrito. A interface mostra a nota ao lado: "Escrito junto com a decisão, antes de saber os resultados. O que aconteceu de fato: …".

A memória episódica do ciclo agora diz `Pretendia: … Tentou: a: feita; b: pendente (código). Aconteceu: …`.

## Áudio

`closeAudio(ctx)` (`src/habitat/audio.ts`) é idempotente: guarda os contextos fechados num WeakSet, confere o estado e nunca lança erro. Isso corrige o "Cannot close a closed AudioContext".
