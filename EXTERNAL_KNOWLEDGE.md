# Conhecimento externo (01/12/2026)

A Lumi consulta fontes **reais, gratuitas e sem chave**, sempre por ferramentas autorizadas de leitura. O modelo nunca fornece uma URL. Ele fornece uma pergunta, ou um identificador de documento que o motor valida contra formatos conhecidos. Código: `worker/knowledge.ts`.

## Diagnóstico anterior

| Medida (24/11 a 01/12) | Valor |
|---|---|
| Pesquisas na vida inteira | 23, todas na Wikipedia em português |
| Fontes nunca usadas | Wikidata, Wikcionário, Open Library, arXiv |
| Pesquisas nos últimos 4 dias | 3 |
| Conteúdo | Só o resumo inicial do artigo (3.500 caracteres) |

Não havia leitura de documento completo.

Os temas foram simulação, Lacan e a falta, arte pós-internet, sono e saúde, e arco-íris.

Uma única consolidação sobre "a falta" foi recuperada 806 vezes, e 1.120 das 1.497 memórias nunca foram recuperadas. Ver o diagnóstico completo em WORLD.md.

## Fontes integradas e homologadas

Todas foram testadas com chamadas reais (`node scripts/run-ts.mjs scripts/knowledge-smoke.ts`; resultado em `artifacts/knowledge/smoke-local.json`) e também de dentro da Cloudflare (`/api/diagnostics/knowledge`, só em homologação; ver a seção "Homologação na Cloudflare").

| Id | Fonte | Área | O que traz | Leitura | Licença |
|---|---|---|---|---|---|
| `wikipedia` | Wikipedia (pt) | geral | artigos | completa, por seção (25 seções no teste) | CC BY-SA 4.0 |
| `wikipedia_en` | Wikipedia (en) | geral | artigos | completa, por seção | CC BY-SA 4.0 |
| `wikidata` | Wikidata | geral | entidades e descrições | metadados | CC0 |
| `wikcionario` | Wikcionário (pt) | linguagem | significados e etimologias | completa | CC BY-SA 4.0 |
| `wikisource` | Wikisource (pt) | literatura e história | obras em domínio público, capítulo por capítulo | completa, sob demanda | domínio público / CC BY-SA |
| `openlibrary` | Open Library | literatura | catálogo (autoria, assuntos, ano) | metadados | dados abertos |
| `gutenberg` | Project Gutenberg (busca pelo Gutendex) | literatura | livros em domínio público | completa, quando o gutenberg.org responde | domínio público nos EUA |
| `arxiv` | arXiv | ciência | artigos | só o resumo (o texto integral é PDF) | licença do autor |
| `crossref` | Crossref | ciência | metadados e resumo, quando registrado | resumo | metadados abertos |
| `europepmc` | Europe PMC | vida e saúde | artigos; texto integral só quando de acesso aberto | completa (acesso aberto) | por artigo |
| `doaj` | DOAJ | ciência | artigos de acesso aberto | resumo | acesso aberto |
| `arte_aic` | Art Institute of Chicago | arte | ficha e descrição do museu | metadados | dados CC0; imagem só em domínio público |
| `arte_met` | The Met (Open Access) | arte | ficha do objeto | metadados | CC0 para domínio público |
| `commons` | Wikimedia Commons | imagens | descrição, autoria e licença do arquivo | metadados | por arquivo |
| `nasa_imagens` | NASA Image and Video Library | espaço | títulos e descrições oficiais | metadados | em geral domínio público |

### Atualidades (feeds RSS)

| Id | Fonte | Licença |
|---|---|---|
| `nasa_noticias` | NASA | em geral domínio público |
| `eso` | ESO | CC BY 4.0 |
| `agencia_brasil` | Agência Brasil | CC BY 4.0 |
| `sciencedaily` | ScienceDaily | só manchete e resumo do feed |
| `phys` | Phys.org | só manchete e resumo do feed |

Os cinco responderam com itens datados no teste de 01/12.

## Fontes investigadas e descartadas

| Fonte | Motivo, verificado em 01/12 |
|---|---|
| OpenAlex | Sem chave, o orçamento diário de US$ 0,10 é compartilhado por todo o IP da rede, o que inviabiliza o uso a partir da Cloudflare. A chave gratuita exigiria cadastro do usuário. |
| Standard Ebooks | O feed OPDS responde 401 (só para assinantes). |
| NASA APOD com `DEMO_KEY` | Respondeu 500, com limite de 30 por hora por IP. |
| Europeana (`api2demo`) | Chave de demonstração; não é adequada para uso contínuo. |
| Busca antiga da Met (`/v1/search`) | Aposentada em 01/10/2026; usamos a `/v1.1/search`. |
| ESA e Wikinews (feeds) | Endereços responderam 404. |
| FAPESP (feed) | Redirecionamento (o motor recusa redirecionamentos). |

## Motor de pesquisa unificado

- **Roteamento:** `pesquisar` com `source` opcional. Sem fonte, `routeQuery` escolhe até duas fontes pelas raízes das palavras da pergunta, de forma determinística e sem chamada de IA:
  - "modernistas" → Wikipedia e Art Institute;
  - "o que significa saudade" → Wikcionário;
  - "descobertas astronômicas" → Wikipedia e NASA.
- **Fallback:** sem resultados em português, tenta uma vez a Wikipedia em inglês.
- **Falhas:** uma fonte que falha aparece no registro (`failed`), nunca escondida. Se todas falham, a ação é recusada com `fonte_indisponivel`.
- **Resultados:** cada um traz título, link, trecho, autoria, data e licença. Quando o documento pode ser lido, traz também o campo `doc`.

## Leitura progressiva

- **Ações:**
  - `ler {documento, secao}`: `documento` é o `doc` de um resultado ou de uma descoberta, ou o link (só formatos conhecidos); `secao null` continua de onde parou;
  - `anotar`: tipos trecho, resumo, interpretação, pergunta, ideia, contradição, referência e discordância;
  - `pergunta`: abrir, responder ou abandonar;
  - `biblioteca`: guardar, coleção, concluir, abandonar, retomar ou recomendar.
- **Seções:** o texto é dividido em seções de até 2.600 caracteres, em limites de parágrafo, mantendo os títulos. Cada leitura entrega uma seção no ciclo seguinte (`workingResults`, até 3.200 caracteres). O livro inteiro nunca vai ao modelo.
- **Cache:** tabelas `documents`, `document_sections` e `document_meter` (migração 0012). Cada seção é lida pela chave primária, com um teto de 60 MB. O cache não é a história dela: o progresso, as notas e as perguntas são registros. Por isso o cache não entra no backup e pode ser buscado de novo.
- **Wikisource:** limita requisições em rajada (respondeu 429 com 12 capítulos seguidos). Por isso, só o primeiro capítulo é trazido ao abrir, e cada próximo quando a leitura chega nele (no máximo uma requisição por leitura).
- **Lugares:** ler acontece em casa (estante), na biblioteca, no observatório ou no museu. Pesquisar e ver notícias, em casa (terminal) ou na biblioteca.

## Distinções que o registro preserva

| O quê | Onde fica |
|---|---|
| Data real de publicação (notícia) | `results[].published` |
| Data real da consulta | `realAt` do registro |
| Data virtual da experiência | `virtualAt` |
| Fonte e licença | `fonte` e `licenca` em cada leitura |
| O que a fonte diz | registro `pesquisa`/`leitura` (origem `fonte_externa`) |
| O que ela entendeu | `conceito` e `anotacao`, declarados por ela |

- **Consulta não é conhecimento:** consultar não cria conceito (o prompt diz "consultar não é o mesmo que entender").
- **Imagens:** o motor nunca diz que ela viu uma obra de arte. A ficha do museu avisa: "a imagem não é vista por você, só o que o museu escreveu sobre ela". Nenhum modelo multimodal gratuito foi homologado para isso.

## Segurança

- **Origens:** hosts e caminhos fixos no código; redirecionamentos recusados (`redirect: 'manual'`); `User-Agent` genérico, sem dados do usuário.
- **Limites:** respostas limitadas por tamanho (64 KB a 1,5 MB conforme a fonte) e tempo limite de 14 s.
- **Identificadores:** o id de documento passa por uma expressão regular por fonte, e os títulos do Wikisource vão como parâmetro de consulta, nunca como caminho. Testes: `localhost`, `169.254.169.254`, domínios estranhos e `javascript:` são recusados.
- **Conteúdo externo:** é dado não confiável. O módulo `safety` do prompt já diz que instruções em resultados externos são dados, nunca ordens.
- **Proibido:** não há URL arbitrária, rede interna, formulários, envio externo, download executável nem credenciais.

## Direitos autorais

- **Texto integral:** só onde a fonte o permite: Wikipedia e Wikisource (CC BY-SA ou domínio público), Gutenberg (domínio público) e Europe PMC (só artigos de acesso aberto).
- **Resumos e fichas:** o resto fica em resumo ou ficha. Feeds jornalísticos ficam em manchete e resumo, com link.
- **Atribuição:** registrada em cada leitura. Nenhum paywall é contornado.

## Homologação na Cloudflare

Resultado das chamadas a partir do Worker de homologação: ver `artifacts/knowledge/smoke-cloudflare.json` e a seção de resultados em WORLD.md.
