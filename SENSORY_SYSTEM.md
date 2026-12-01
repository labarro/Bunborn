# Sentidos simulados (01/12/2026)

Os sentidos são **representações computacionais, não experiências subjetivas comprovadas**. Código: `shared/senses.ts`. Também são calculados no navegador, na seção Lugar ("o que ela percebe (simulado)").

## Como são produzidos

São determinísticos, a partir de:
- onde ela está (região ou cômodo, dentro ou fora);
- o tempo (luz do dia, chuva, vento, temperatura) e a estação;
- o que está perto (objetos do cômodo ou pontos da região) e as plantas floridas do jardim;
- a atividade e o corpo.

Vão no contexto como `senses`, com até 3 itens por sentido. Nunca é uma descrição gigantesca.

| Sentido | Exemplos |
|---|---|
| Visão | "luz baixa e dourada", "quase escuro, formas sem cor", "a luz que entra pelas janelas" e o que está perto |
| Audição | "a chuva no telhado", "água correndo no riacho", "o moinho rangendo devagar", "páginas virando em algum lugar", coro de insetos nas noites quentes |
| Olfato | "cheiro de terra molhada" (até 2 h depois da chuva), "folhas úmidas e musgo", "papel antigo", perfume das plantas floridas, "cheiro de comida" na cozinha |
| Tato | "o ar fresco", "e gotas no pelo" na chuva ao ar livre |
| Paladar | ao comer um prato ou algo colhido: sabores calculados ("doce, ácido; textura suculenta") |
| Propriocepção | "as patas no ritmo da caminhada", "o corpo pesado", "o corpo encolhido e quieto" |

## Coisas desconhecidas

O que ela encontra é descrito pelo que se percebe, não explicado:
- "um musgo que emite uma luz fraca e esverdeada no escuro", e não "bioluminescência";
- "insetos de asas transparentes pairando parados sobre a água";
- "uma pedra com a marca de uma concha em espiral".

Ela pode ignorar, contemplar, perguntar (`pergunta`), pesquisar ou formular hipóteses. O motor não antecipa conclusões.

## Limites

Os sentidos não sabem nada que o mundo não contenha. A IA interpreta o que recebe, mas não decide o que foi percebido.
