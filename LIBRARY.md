# Biblioteca (01/12/2026)

A biblioteca da Lumi é o conjunto de documentos reais que ela abriu. Cada um tem um registro `livro`, uma versão por mudança, com:
- documento, título, autoria e fonte;
- link e licença;
- estado (`na_estante`, `lendo`, `concluido`, `abandonado`);
- seção atual e seções lidas;
- total conhecido, coleção, nota e número de anotações.

## Como os livros chegam

- **Pesquisa:** resultados com `doc` (Wikipedia, Wikisource, Gutenberg, arXiv, Europe PMC de acesso aberto, Crossref com resumo, fichas de museu).
- **Biblioteca da vila:** explorar as estantes revela obras reais com `doc`, verificadas no Wikisource em 01/12. Não aparece livro que nunca foi encontrado.
- **Museu e observatório:** fichas de pinturas e o verbete de constelações.

## Ações

| Ação | O que faz |
|---|---|
| `ler {documento, secao}` | Abre (se preciso) e lê uma seção; `secao null` continua de onde parou. O texto chega no ciclo seguinte (até 3.200 caracteres). |
| `anotar {documento, secao, tipo, texto}` | Trecho, resumo, interpretação, pergunta (abre também uma pergunta), ideia, contradição, referência ou discordância |
| `pergunta {acao, id, texto, resposta}` | Abre, responde ou abandona perguntas que atravessam ciclos |
| `biblioteca {acao, documento, colecao, nota}` | Guardar na estante, coleção, concluir, abandonar, retomar, recomendar ao observador |

No contexto vão no máximo 3 leituras em andamento e 4 perguntas abertas. Nada obriga a seguir uma referência.

## Armazenamento

- **Texto:** as seções ficam no cache do D1 (`documents`, `document_sections`), lidas pela chave primária, com teto de 60 MB. Só se guarda texto integral quando a fonte permite (domínio público, CC BY-SA, acesso aberto).
- **Wikisource:** traz cada capítulo quando a leitura chega nele.
- **Backup:** o progresso e as notas são registros e entram no backup. O cache pode ser buscado de novo.

## Observador

Na aba **Mundo › Biblioteca**:
- leituras com progresso, estado, coleção e link de origem;
- anotações por livro, perguntas e recomendações.

No Neural Atlas, cada documento lido é um nó ▬. As ligações aparecem quando um conceito cita uma leitura, quando uma pergunta surge de um livro ou quando uma descoberta levou à leitura.
