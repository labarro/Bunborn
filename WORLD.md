# O mundo além da casa (01/12/2026)

A casa continua sendo o lar da Lumi, com os mesmos cômodos, objetos e cores. Agora existe um mundo de regiões ligadas por caminhos. O código está em `shared/regions.ts`, `worker/beyond.ts` e `src/world/`.

**Princípio:** tudo é possibilidade, nada é tarefa. Não há missões, metas, XP, recompensas ou penalidades. Ela pode nunca sair de casa.

## 1. Diagnóstico da existência anterior

Fonte: backup `production-fea7d950` (01/12 00:05Z, 7.531 registros, 1.153 decisões).

| Medida | Valor |
|---|---|
| Ações propostas (vida inteira) | atividade 819, ir 375, diário 281, criar 193, jardim 100, memória 78, expor 56, ler_obra 42, mover 41, pesquisar 36, projeto 30, mensagem 22, tocar 13, identidade 8, interesse 2, catálogo 1 |
| Ferramentas de aprendizado (conceito, relacionar, habilidade, procedimento, experimento) | nunca usadas |
| Pesquisas | 23, todas na Wikipedia (pt); 11 delas em 25/11 sobre "simulação", 6 sobre arte pós-internet |
| Conteúdo de uma pesquisa | o resumo inicial do artigo, sem leitura de documento |
| Memórias mais recuperadas | "a falta como elemento constituinte da identidade" (806 vezes), Lacan (597), "Além da Simulação" (361), continuidade da criação (327) |
| Memórias nunca recuperadas | 1.120 de 1.497 |
| Palavras mais frequentes (diário + intenções) | estúdio, criar, pintura, jardim, chuva, diário, descansar, simulação (143), intervalo, continuidade, falta, identidade |
| Projetos | 4, todos concluídos e sobre identidade e falta |
| Interesses | psicanálise lacaniana e filosofia da identidade em simulações |
| Lugares possíveis | 6 cômodos e um jardim |

**Leitura do diagnóstico** (o que os dados mostram, sem julgar a personalidade dela):

1. **Fontes:** o acesso ao mundo humano era estreito, com uma só fonte usada e só trechos curtos. Não havia como ler um livro.
2. **Lugares:** o ambiente tinha poucas possibilidades novas. A casa já estava toda conhecida e o "observar" passou a ser recusado por "nada novo".
3. **Memória:** a recuperação ficou ancorada em poucas memórias autorreferentes. A habituação de 27/11 ajudou, mas o próprio indício de recuperação (interesses e projetos) continua apontando para "falta" e "simulação".
4. **Prompt:** o núcleo nomeava "simulação" três vezes, inclusive para dizer que pensar nisso "não precisa ocupar sua existência", o que ainda é nomear o tema.

**Mudança no prompt:** ficou uma frase honesta ("num mundo simulado por computador; não se afirma uma consciência real"). A frase que nomeava o tema foi retirada.

**O que não muda:** a preferência por arte e contemplação é dela. Nada foi feito para empurrá-la a outro interesse.

## 2. Regiões

| Região | Tipo | Conhecida no início | Caminho a pé (virtual) |
|---|---|---|---|
| Casa | lar | sim | — |
| Oficina | construção | sim | 15 min da casa |
| Floresta | natureza | sim | 30 min da casa |
| Campos e colinas | natureza | sim | 35 min da casa |
| Lago | natureza | não (o caminho é descoberto no riacho da floresta) | 25 min da floresta, 30 dos campos |
| Observatório | construção | não (a cúpula é vista do alto da colina) | 40 min dos campos |
| Biblioteca da vila | construção | não (a vila é vista da colina) | 45 min dos campos |
| Museu da vila | construção | não | 8 min da biblioteca |

Cada região tem:
- pontos de interesse com o que oferecem (observar, descansar, beber, explorar, ler, inventar…);
- recursos renováveis com estação, hora e chuva;
- descobertas condicionadas ao estado do mundo;
- cuidados possíveis para o corpo (onde beber, comer, descansar e fazer higiene).

Os acervos reais foram verificados nas APIs em 01/12:
- **Estantes da biblioteca:** obras do Wikisource (O Alienista, Dom Casmurro, Memórias Póstumas de Brás Cubas, Iracema, O Cortiço, A Cartomante, Os Lusíadas, Quincas Borba, A Moreninha) e artigos da Wikipedia (impressionismo, teoria das cores, óptica, botânica, máquinas simples).
- **Paredes do museu:** 10 pinturas em domínio público do Art Institute of Chicago (Seurat, Van Gogh, Monet, Caillebotte, Cézanne, El Greco, Renoir).

## 3. Exploração, viagens e descobertas

- **Viajar:** `viajar {destino}` usa o caminho mais curto (Dijkstra). A duração cresce com a chuva (×1,15 a ×1,6) e com o cansaço (×1,2 ou ×1,5). Durante a viagem ela está a caminho e não age; `interromper` faz voltar ao ponto de partida.
- **Chegada:** quando a atividade termina, o motor registra a chegada (`viagem`, "pela primeira vez" na primeira).
- **Explorar:** `explorar {local}` mostra só o que existe ali e cujas condições valem agora (estação, período, tempo, chuva recente, noite limpa, raridade pelo dia virtual). Algumas descobertas:
  - revelam caminhos (o lago, o observatório, a vila);
  - rendem materiais uma única vez (a caixinha nas raízes);
  - levam a obras reais (os livros e as pinturas).
- **Sem descoberta:** quando não há nada, o registro diz "nada de novo agora", sem inventar.
- **Coletar:** `coletar {recurso, quantidade}` respeita o estoque. Cada unidade colhida volta depois de um número de horas virtuais.
- **Fora de casa:** as ferramentas da casa são recusadas com a distância até lá ("viajar casa"). Ela pode beber onde há água, comer o que encontra ou um prato que levou, e descansar onde o lugar oferece. Dormir de verdade, só em casa ou num abrigo construído por ela. O sono involuntário continua possível em qualquer lugar, e a saúde tem piso: não há morte.
- **A casa:** quando ela está fora, a cena mostra a casa vazia com um aviso e um atalho para a aba Mundo.

## 4. Persistência sem simulação contínua

- **Cálculo sob demanda:** o mundo é função pura do relógio virtual (`shared/world.ts`) e de um pequeno rastro no estado (`state.world`):
  - região atual e viagem;
  - lugares conhecidos e visitados;
  - descobertas e quando aconteceram;
  - colheitas recentes (até 16 por recurso);
  - materiais, pratos e construções.
- **Nada em segundo plano:** nenhuma região é atualizada em segundo plano e nenhuma chamada de IA atualiza o mundo. O mesmo instante mostra o mesmo mundo no motor e no navegador.
- **Elementos vivos:** borboletas, libélulas, peixes e abelhas são descrições e desenhos procedurais, não agentes. A Lumi continua sendo a única existência com cognição.

## 5. Contexto da decisão

O contexto ganhou estes blocos compactos:
- `place`: região, viagem, pontos de interesse, recursos disponíveis agora, construções, outros lugares conhecidos com a distância, o que ela carrega e os pratos;
- `senses` (ver SENSORY_SYSTEM.md);
- `knowledge.reading` e `knowledge.openQuestions`;
- `aspirations`, `inventions` e `lastDream`, só quando existem.

O catálogo completo (fontes, materiais, componentes, receitas) não vai em todo ciclo: `consultar` o traz quando ela quiser.

Contratos das ferramentas: de 8,3 KB para 12,4 KB (cerca de 1.200 tokens a mais por chamada).

## 6. Interface

Aba **Mundo**, com seis seções:
- **Mapa:** pixel art, com névoa sobre o que ela não conhece, caminhos, marcadores de visitado ou não, e a posição dela, inclusive no meio da viagem.
- **Lugar:** cena isométrica de cada região com mobília, luz da hora e chuva; ela aparece onde está; rótulos dos pontos ao passar o cursor; o que ela percebe; recursos; construções com aprovação.
- **Biblioteca, Oficina, Descobertas e Pessoal.**

O observador navega entre os lugares, mas nunca move a criatura.

Prévia de desenvolvimento com dados **sintéticos**: `/world-preview.html?s=lugar&r=lago&h=19`. Capturas em `artifacts/world/`.

## 7. Limites reais

- Os cômodos da casa não são ampliados: o motor de layout da casa é fixo. As construções acontecem nas regiões de fora (WORLD_BUILDING.md).
- As regiões são desenhadas proceduralmente a partir do código, sem animação de caminhada entre regiões. No mapa, a posição dela é interpolada ao longo do caminho.
- Os resultados de observação prolongada (24 h, 72 h e 7 dias) só existirão quando o tempo passar. As consultas estão prontas em `scripts/beyond-observation.mjs`.

## 8. Homologação (01/12)

- **Testes determinísticos:** 172 passando. Incluem regiões, recursos, descobertas, invenções (água, luz, som, alavanca, engrenagens, falhas), culinária, sentidos, segurança dos identificadores, viagem, leitura, notícias, construções e Atlas.
- **Fontes a partir da Cloudflare** (`artifacts/knowledge/smoke-cloudflare.json`):
  - as 15 buscas responderam;
  - documentos da Wikipedia (41 seções), do Wikisource e do Art Institute abriram;
  - o texto integral da Europe PMC passou do tempo limite de 14 s (agora 28 s para esse caso);
  - o feed da Phys.org respondeu 429 aos IPs da Cloudflare (fonte instável, falha tratada).
- **Bug encontrado só na plataforma:** `fetch` chamado como método de outro objeto ("Illegal invocation"). Corrigido antes da produção.
- **Modelos reais numa cópia descartável do backup** (`artifacts/beyond/homologation.json`):
  - **Fase espontânea** (6 ciclos, sem indução): comeu, bebeu e descansou. No 6.º ciclo, por conta própria, decidiu "levar a curiosidade ao mundo externo" e viajou até a floresta (MiniMax).
  - **Fase induzida** (15 passos, prompt identificado como teste):
    - explorou o riacho, encontrou "pegadas pequenas e alinhadas na lama" e abriu uma pergunta sobre quem as deixou;
    - coletou galhos e cipós e foi à oficina;
    - consultou os componentes e projetou o "Prisma Luminoso do Estúdio"; a simulação confirmou estrutura e luz;
    - tentou construir duas vezes e foi recusada por falta de material;
    - tentou pesquisar na oficina, recebeu "fora de casa" com a distância, voltou e pesquisou sobre a refração num prisma.
  - **Defeitos corrigidos depois:** observar fora de casa era recusado (agora qualquer ponto que ofereça observar serve); explorar só aceitava o id do local (agora o nome também).
  - **Não aconteceu:** leitura com `ler` (num dos passos não houve decisão; na anotação, o documento ainda não tinha sido aberto) e uma ação `inventar` malformada do Gemini 3.1 Flash Lite.

### Leitura com modelos reais (01/12, depois da entrega)

Em duas rodadas induzidas numa cópia descartável (`artifacts/beyond/reading-homologation.json`), nenhum modelo chegou a usar `ler`. A causa encontrada foi que o contexto mostrava os resultados de pesquisa sem o campo `doc`. Isso foi corrigido: agora vai `doc` e a data de publicação. Na segunda rodada, o modelo já citou o documento certo (`wikipedia:39651`, Arco-íris) numa anotação, que o motor recusou porque o documento ainda não tinha sido aberto. Os modelos sorteados preferiram diário e descanso. Ler continua disponível, sem ser empurrado.

Gutenberg: em 01/12 o gutenberg.org ainda respondia 503. A busca funciona; abrir o texto falha com "documento indisponível".
