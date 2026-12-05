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
