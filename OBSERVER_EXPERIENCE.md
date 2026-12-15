# Experiência do observador

O que mudou na interface com a integridade cognitiva (04/12). A regra continua: mostrar **o que os registros dizem**, sem diagnóstico e sem rótulos inferidos.

## Agora (painel lateral)

`NowPanel` (`src/integrity.tsx`) mostra:
- a situação: em atividade, contemplando, dormindo, viajando, aguardando plano, cognição indisponível, pausada…;
- a atividade e quanto falta;
- o plano com as etapas que esperam;
- as pinturas pendentes;
- os últimos resultados, como chips de status;
- o impedimento atual, quando houver.

O painel se atualiza a cada revisão do estado.

### 15/12: redesenho

O painel ficou mais curto e legível na barra lateral:
- uma frase de estado com ponto colorido (verde em atividade, azul em repouso, vermelho em falha), por exemplo "Pensando no que fazer";
- os resultados da última decisão em lista, com ✓ ou ✕ e o motivo em português ("descansar · o lugar não oferece isso"), em vez de códigos técnicos em chips vermelhos;
- a pintura pendente numa linha;
- o rodapé "decidiu há 3 min · próxima em até 2 min".

## Monitoramento: integridade

`IntegrityPanel`, com abas de 24 h, 72 h e 7 dias, mostra:
- taxas feitas, recusadas, adiadas, pendentes e canceladas;
- recusas por categoria, separando as **do sistema** das **por escolha**;
- códigos mais frequentes;
- recusas por modelo;
- indicadores de novidade;
- interrupções com causa.

Os dados vêm de `/api/integrity?hours=24|72|168`. A resposta é pública e fica em cache por janela.

## Registros

- **Diário, Memórias, Conversas e Intenções:** separadores por dia.
- **Cabeçalhos:**
  - Só os tipos que têm título usam `h3`: obra, projeto, interesse, conceito…
  - O resto é texto corrido. Textos longos abrem com "Ler tudo".
- **Nomes dos tipos:** legíveis, por exemplo "Tendência observada pelo motor" e "Ação não realizada".
- **Nota de integridade** nos textos escritos antes de saber o resultado das ações.
- **Nota de legado** nos `conceito` automáticos anteriores a 28/11.
- **Projetos:**
  - "k de n etapas" e etapas com ✓ ou ○, sem riscado;
  - **Resultado concreto**: obras ligadas pelo `projectId`, com formato e versão;
  - número de evidências.
- **Interesses:**
  - "declarado em · N evidência(s) · intensidade declarada";
  - uma dica explica que a intensidade é o valor declarado, não a presença nos registros.
  - Isso substitui o "força 10%".

## Personalidade

`PersonalityPanel` (`src/personality.tsx`, dados de `/api/personality`) mostra quatro blocos:

1. **Nas palavras dela:**
   - descrição e traços declarados (versão e evidências);
   - interesses com as evidências citadas;
   - mudanças de identidade.
2. **O que ela escolhe quando está livre:**
   - Considera só atividades começadas com fome < 70, sede < 70, sono < 75 e energia > 25, sem contar cuidados do corpo. São as únicas situações comparáveis, em que outras opções estavam abertas.
   - Mostra barras com exemplos (a intenção dela) e a divisão por hora do dia.
   - Amostra pequena é anunciada como pequena.
3. **Cuidados do corpo:** comer, beber, dormir e higiene, com o nível médio de necessidade ao começar. Isso é fisiologia, não traço.
4. **Registros de tendência do motor:** os 165 registros "Distribuição observada" ficam atrás de um botão, em vez de 165 cartões.

## Mundo

O mapa ganhou uma legenda com contagens:
- onde ela está (destaque dourado);
- visitado;
- conhecido mas nunca visitado (rótulo tracejado e itálico);
- ainda desconhecido (aparece quando ela descobre).

## Acervo

Filtro por formato com contagens (pinturas, músicas, textos, objetos, pixel art).

### Música

A música agora mostra um **piano roll** em SVG feito com as notas reais da obra. O cursor acompanha a reprodução, e um resumo traz a duração, a extensão e os ritmos.

O áudio fecha sem erro (`closeAudio` idempotente).

## Celular

A revisão em Chromium (`scripts/integrity-visual.mjs`) cobre 320, 390, 768, 1440 e 1920 px. Os painéis novos usam grade fluida. As barras de escolha passam para duas linhas abaixo de 480 px, e a legenda do mapa quebra linha.
