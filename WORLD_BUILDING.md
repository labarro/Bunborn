# Construções e transformação do mundo (01/12/2026)

Código: `shared/structures.ts`, ação `construcao` em `worker/beyond.ts`, aprovação em `POST /api/structures/decide`.

## O que ela pode construir

As construções ficam nas regiões de fora. Os cômodos da casa não são ampliados, porque o layout da casa tem motor fixo; esse limite é real.

| Tipo | Onde | Etapas e materiais | Grande |
|---|---|---|---|
| Banco | floresta, lago, campos, observatório | estrutura (2 tábuas), acabamento (1 resina) | não |
| Mirante | campos, lago, floresta | fundação (3 pedras), estrutura (3 tábuas, 2 galhos), acabamento (2 cipós) | não |
| Ponte | floresta | apoios (2 pedras), tabuleiro (3 tábuas), corrimão (2 cipós) | não |
| Caminho de pedras | floresta, lago, campos | traçado (2 pedras), calçamento (3 pedras, 2 pedras lisas) | não |
| Canteiro externo | campos, lago | preparo (2 pedras), terra (4 folhas) | não |
| Estufa | campos, lago | planejamento, fundação, estrutura, vidros, acabamento | sim |
| Abrigo | floresta, campos, lago | planejamento, fundação, paredes, telhado, acabamento | sim |
| Galeria ao ar livre | campos, floresta | planejamento, painéis, cobertura | sim |

## Como acontece

- **projetar:** no lugar onde quer construir. O lugar decide o que cabe; uma ponte no lago é recusada com o motivo.
- **avancar:** uma etapa por vez, gastando os materiais de verdade e levando 40 minutos virtuais.
- **abandonar e retomar:** sem burocracia.
- **Aprovação:** uma construção grande muda o mapa do mundo e fica **aguardando a aprovação do observador**. Na aba Mundo › Lugar, o observador autenticado vê "aprovar" ou "recusar".
- **Prontas:** oferecem o que o tipo diz. O banco serve para descansar e observar. O **abrigo permite dormir fora de casa**.
- **Desenho:** aparecem na cena da região com andaimes enquanto estão em obra, num lugar fixo pelo id.

Até 12 construções ativas ou prontas. Tudo é virtual e gratuito.

## Por que assim

O mundo se transforma conforme a trajetória dela: o que ela constrói fica lá, onde ela o deixou.
