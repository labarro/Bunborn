# Curiosidade e aprendizado

Princípio (memória do projeto): **ela aprende pela experiência**. O prompt não traz remédios nem metas; o que muda é o que ela percebe e o que o corpo e o mundo permitem.

## Por que a pesquisa parou

Depois de 01/12 ela fez 0 pesquisas em 808 decisões. Antes, 36 em 1 173. Isso aconteceu em todos os modelos, então não era uma questão de modelo. A causa era a dinâmica dos motivos:

- Criar **aumentava** a vontade de criar (+8 por obra, mais deriva para cima).
  - A criatividade ficava em cerca de 99.
  - O roteador (`categorize`) manda para `criatividade` sempre que esse motivo passa de 70: foram 699 de 808 decisões.
- Acontecimentos e descobertas quase não alimentavam a curiosidade.
- A pista de memória trazia o último diário, que trazia de volta os mesmos temas.

## O que mudou (sem metas, sem regras)

| Antes | Agora |
|---|---|
| criar: criatividade +8 | criar **descarrega** a vontade: −15 (seção de obra −8, diário −3) |
| criatividade com deriva para cima | deriva para 50 (0,04/h); pesquisar dá +4 de criatividade (ideias novas) |
| curiosidade quase parada | deriva para 55; tempo de pesquisa +3/h; acontecimento do mundo percebido +1,5 (raro +5); descoberta +8, e a primeira descoberta também dá criatividade +4 |
| pesquisa recente fora do contexto | pesquisas das últimas 72 h voltam como conhecimento ativo |
| descobertas soltas | `naoInvestigado`: descobertas recentes sem pesquisa ou leitura depois delas aparecem como **fato**, com a informação de que `pesquisar` e `ler` alcançam fontes reais |

Nenhuma dessas mudanças obriga a pesquisar. Os testes conferem apenas que a criatividade não fica presa em 99 e que descobertas sem explicação aparecem como fato.

## Eco de memória

Duas memórias foram lembradas 1 617 e 1 110 vezes.

- **Pista de recuperação:**
  - Agora vem do **presente**: intenção atual, lugar, plano, acontecimentos recentes, projetos ativos, pesquisas recentes.
  - Diário e interesses não fazem mais parte da pista.
- **Habituação:**
  - −1,1 × exibição recente × hábito.
  - −1 extra para uma memória mostrada na decisão anterior que já foi lembrada 30 vezes ou mais.

## Conceitos

- Os 20 registros `conceito` antigos têm `researchId`.
  - Eram consultas convertidas automaticamente até 28/11.
  - Ficam preservados, com uma nota na interface.
- Conceito é o que **ela** declara ter entendido, com evidência.
  - Uma consulta é uma pesquisa.
  - O painel de integridade conta as duas coisas separadamente.

## Indicadores (observação, nunca metas)

`/api/integrity` e o painel de Monitoramento mostram, para 24 h, 72 h e 7 dias:
- descobertas, perguntas abertas, pesquisas e leituras;
- conceitos declarados, hipóteses e experimentos, invenções;
- obras novas e revisões, projetos que avançaram, viagens;
- diários e diários quase repetidos;
- similaridade média entre diários e temas recorrentes.

Nada disso é enviado a ela.

## 15/12: variedade de mentes e continuidade

Os dados da vida inteira mostram:
- **1 562 das 1 981 decisões** (e 354 das últimas 400) foram roteadas para a categoria `criatividade`, pensadas quase sempre por MiniMax M3.1 Flash e Gemini 3.5 Flash Lite;
- nessa categoria, o Gemini 3.5 Flash Lite escreveu diário em 48 % das decisões e explorou em 0 %;
- ela nunca usou atualidades, ler, pergunta, aspiração, conceito, experimento nem biblioteca;
- só 4 dos 382 diários têm uma pergunta, todas antes de 02/12.

Dois trincos mantinham tudo nessa categoria:
1. A vontade de criar em cerca de 95. A correção de 04/12 nunca chegou a rodar, por causa do incidente (INCIDENT_2026_12_05.md).
2. Qualquer projeto ativo com uma obra ligada, mesmo antiga, contava como "projeto criativo em andamento", para sempre.

Mudanças, todas de infraestrutura ou de memória, sem regra no prompt:
- Um projeto só conta como em andamento se uma obra dele foi feita ou revisada nas últimas 24 h.
- Depois de 6 decisões seguidas em `criatividade`, a próxima é pensada por um modelo de outra categoria. O contexto e a liberdade dela são os mesmos; muda só o modelo.
- `workingResults` só traz leituras das últimas 6 h. Duas releituras de obras de 04/12 ocupavam um terço do contexto dez dias depois.
- `knowledge.pesquisasAnteriores`: as perguntas que ela pesquisou há mais de 72 h continuam visíveis como parte da história dela (pergunta e há quantos dias).

### A terceira trava: "continuidade" de modelo

A homologação com modelos reais de 15/12 mostrou o limite das duas mudanças anteriores. A categoria passou de `criatividade` para `cotidiana`, mas ela escreveu sobre neblina cinco vezes seguidas: `cotidiana` também caía sempre no Gemini 3.5 Flash Lite.

O ranking é determinístico. Além disso, uma regra de **continuidade** mantinha o modelo do ciclo anterior sempre que ele estivesse a até 0,08 do melhor.

Agora a regra é a inversa. Entre modelos de pontuação praticamente igual (a mesma margem de 0,08), o ciclo seguinte é pensado por um modelo **diferente** do anterior; em `cotidiana`, isso inclui Gemini 3.5 Flash Lite, GPT-OSS 120B e 20B e MiniMax M3.1 Flash.

Identidade, memórias e contexto não mudam, e o custo é o mesmo: uma chamada por decisão. A seleção manual do responsável continua tendo prioridade.

### 15/12, tarde: as primeiras 9 horas e os ajustes seguintes

De 03:38 a 12:33 foram 68 decisões em produção. Ela saiu da obsessão por criar, conversou, foi ao jardim e explorou. Mas a manhã virou outro circuito: "descansar no banco ouvindo a chuva" quatro vezes seguidas, e de 10:27 a 12:33 quase só observar a janela e escrever sobre a serenidade.

**Causas medidas:**
- A troca de modelo não acontecia. O melhor (Gemini 3.5 Flash Lite, 0,92) ficava 0,15 acima dos seguintes, fora da margem de 0,08. Os três modelos da Groq eram excluídos porque o contexto (cerca de 10 mil tokens) passa do limite por minuto do plano gratuito.
- A vontade de criar caiu de 95 para 1: 15 por obra, 3 por diário, e recuperação de só 4 % da distância até 50 por hora acordada.
- O tédio ficava perto de 0. O diário contava como trabalho envolvente (−12 por hora), e repetir a mesma atividade nunca cansava.

**Ajustes (corpo e infraestrutura, sem regra no prompt):**
- **Monotonia:** a mesma atividade três ou mais vezes nas últimas seis aumenta o tédio, e a repetida alivia menos. Cuidados do corpo, sono e deslocamentos não contam. O histórico fica em `state.recentKinds`.
- **Vontade de criar:** volta para 50 a 12 % por hora acordada (meia-vida de cerca de 6 h); o diário gasta 1, não 3.
- **Troca de modelo:** entre candidatos a até 0,2 de pontuação.
