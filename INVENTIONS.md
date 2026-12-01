# Invenções, materiais e culinária (01/12/2026)

Código: `shared/materials.ts`, `shared/inventions.ts`, `shared/cooking.ts`, `worker/beyond.ts` (ação `inventar`), `src/world/inventionArt.ts`.

## Materiais

São 35 materiais virtuais com propriedades numéricas que o motor usa:
- cor, textura e rigidez;
- peso, flexibilidade e durabilidade;
- se seguram água, se são ocos ou transparentes;
- ressonância e se emitem luz;
- sabores e nutrição, para os comestíveis.

As regras são simplificadas e coerentes. **Não são a física do mundo real.**

| De onde vêm | Exemplos |
|---|---|
| Floresta | galhos, cipós, folhas, resina, flores vermelhas, cogumelos (depois da chuva), amoras (verão e outono), hortelã, musgo luminoso (à noite) |
| Lago | argila, juncos (ocos e impermeáveis), pedras lisas, conchas, flores azuis |
| Campos | flores amarelas, pedras, sementes, mel |
| Estoque da oficina (renovável) | tábuas, chapas de metal, arame, vidro, lamparinas, papel |
| Casa (renovável) | farinha, sal, retalhos de tecido |
| Jardim (colher) | 3 unidades da espécie colhida e sementes |

**Preparar** (na oficina) transforma materiais: galhos em tábua, flores em pigmentos amarelo, azul e vermelho, folhas em papel.

## Linguagem de construção

Uma invenção é **dado, nunca código**:
- nome e finalidade;
- até 16 componentes `{id, tipo, material, tamanho 1–4, dentes?, alvo?, cor?}`;
- até 32 conexões `{de, para, tipo}`.

Não há execução arbitrária, acesso a arquivos, rede, credenciais ou código-fonte. O simulador é uma função pura e limitada.

**Tipos de componente:** base, estrutura, prateleira, recipiente, reservatório, tubo, saída, eixo, roda, engrenagem, alavanca, apoio, corda, caixa de ressonância, sino, luz, lente, interruptor e decoração.

**Tipos de conexão:** fixa, eixo, tubo, apoio e tensionada.

## O que o motor verifica (`simulate`)

| Função | Regra |
|---|---|
| Estrutura | Tudo ligado a uma base; base e estruturas com rigidez ≥ 0,4; peso total ≤ suporte (rigidez × tamanho × 6) |
| Armazenamento | Capacidade das prateleiras rígidas e dos recipientes |
| Água | Reservatório, tubos impermeáveis e ocos (junco, metal, vidro) ligados por "tubo" até uma saída. O alcance é o comprimento dos tubos + 1. |
| Luz | Componente luz feito de material que emite luz (lamparina, musgo luminoso); lentes transparentes ampliam o raio |
| Som | Corda de material ressonante, tensionada, sobre uma caixa de ressonância; ou sino de material muito ressonante. Notas pelo tamanho. |
| Mecânica | Alavanca com apoio (vantagem = tamanho + 1); engrenagens encaixadas por "eixo" (relação de dentes); rodas com eixo |

Uma função que falha fica listada em **"não funciona"**, com o motivo (por exemplo, "cano: cipó vaza"). A invenção continua sendo projeto conceitual e **nunca é apresentada como funcional**.

## Ciclo de vida

1. **projetar:** em qualquer lugar. Valida e simula; cada revisão é uma nova versão.
2. **construir:** na oficina, até 4 componentes por vez, gastando os materiais de verdade. Projeto inválido não é construído.
3. **pronta:** vira objeto guardado da casa, com as capacidades verificadas copiadas: `offers` (tocar, expor), `glow` (raio de luz) e `reach` (alcance da água). Ela coloca o objeto com `mover`.
4. **testar:** na oficina ou em casa. Registra o resultado e, se a invenção estiver colocada, o que ela alcança (canteiros iluminados ou regados).
5. **usar:**
   - a água rega os canteiros plantados no alcance, uma vez a cada 4 horas virtuais (o reservatório enche);
   - a luz faz os canteiros no raio deixarem de ser sombreados pela árvore (regra 2 do jardim);
   - um instrumento toca as composições dela com `tocar`.
6. **desmontar:** devolve os materiais. **abandonar:** guarda o projeto como abandonado.

**Aprendizado:** construir e testar geram registros que servem de evidência real para `habilidade` e `procedimento`. Declarar que aprendeu não basta.

## Exemplos funcionais (testes automáticos, induzidos)

| Invenção | Resultado |
|---|---|
| Regador de juncos: base de madeira, pote de argila, cano e bico de junco | Água (alcance 3); regou o canteiro 1 depois de construída e colocada no jardim |
| Luminária: base de pedra, lamparina, cúpula de vidro | Luz, raio 1,9 |
| Lira: caixa de madeira e duas cordas de arame tensionadas | Som, duas notas |
| Alavanca de madeira sobre apoio de pedra | Vantagem 4 |
| Caixa de engrenagens 24:8 | Multiplica a velocidade por 3 |
| O mesmo regador com cano de cipó | "Não funciona: cano (cipó vaza)" |

Essas invenções são induzidas para homologação e não pertencem à trajetória da Lumi.

## Representação visual

- **Na aba Oficina:** o desenho é gerado do projeto. Cada componente é uma peça isométrica na cor do material, empilhada da base para cima. Brilha só se a luz foi verificada.
- **Na casa:** o objeto `invencao` tem colisão e posição como qualquer móvel (até 3×3), com engrenagem, bico, cordas ou brilho conforme as capacidades.

## Culinária

- **Cozinhar:** `cozinhar {nome, ingredientes}` (até 6) calcula um prato pelas regras:
  - os sabores são a média ponderada dos ingredientes;
  - a harmonia sobe com 2–3 sabores equilibrados e cai quando um sabor domina ou quando há pares que brigam (muito amargo com muito doce, muito salgado com muito ácido);
  - fome e sede vêm da soma.
- **O prato:** fica guardado (até 8) e pode ser **comido em qualquer lugar** (`atividade comer` com o id do prato). Dá a percepção do sabor e um pouco de satisfação.
- **Nunca obrigatório:** a comida de casa continua gratuita e renovável. Receitas reais podem ser pesquisadas.
