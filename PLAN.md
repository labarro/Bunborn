# Plano de execução

## Contrato

Uma existência principal, nascimento explícito e único, **reservado ao usuário**; observação em português; nenhuma IA local, serviço pago ou faturamento. Implantação privada gratuita autorizada (Workers Free e Gemini Free sem faturamento confirmados pelo usuário). Testes apenas em existências descartáveis e bancos isolados.

## Arquitetura decidida antes da implementação

React/TypeScript/Vite; Phaser carregado sob demanda para habitat procedural em pixel art. Worker único serve assets e API no mesmo domínio. Cron de um minuto desperta motor; decisões em média a cada cinco minutos, sem dependência de navegador. D1 guarda estado singleton, registros imutáveis, versões, caixa de mensagens, reservas de orçamento e lease com fencing. Sem frameworks de agentes, embeddings, Vectorize ou Workers AI (um Durable Object SQLite foi adicionado depois como executor único, por causa da CPU; ver Decisões): recuperação textual indexada e pontuação de recência/importância/associações bastam. Ambos os Gemini compartilham estado e identidade.

## Etapas e aceitação

1. Fundação: migração, configuração segura, autenticação por secret do observador e cookie assinado, nenhum segredo no bundle.
2. Nascimento: singleton idempotente, relógio 6x, necessidades determinísticas, atividades recuperáveis, nenhuma morte.
3. Memória: oito categorias, busca limitada, consolidação vinculada a experiências, histórico preservado e exportação/restauração.
4. Autonomia: provedor real Gemini com JSON validado; ferramentas de pesquisa isoladas, interesses e projetos com evidência.
5. Criação: texto, pixels, música, objetos estruturados; versões reais, sem código arbitrário.
6. Habitat: isometria procedural, caminho com colisões, objetos funcionais e reposicionamento validado.
7. Observação: estado vazio honesto, todas as categorias navegáveis, mensagens, mapa e recursos.
8. Confiabilidade: reservas transacionais, lease, backoff, limites, backups e monitoramento.
9. Homologação: testes de integração com D1 local, fluxos de API, falhas, relógios controlados e revisão em navegador. Evidências emergentes reais somente após API configurada e observação prolongada.

## Referências consultadas em 2026-11-23

- [Generative Agents, Park et al.](https://arxiv.org/abs/2304.03442): percepção, recuperação, reflexão e planejamento; adaptar para um agente, sem copiar identidades do experimento.
- [Modelos Gemini](https://ai.google.dev/gemini-api/docs/models): `gemini-3.1-flash-lite`, `gemini-3-flash-preview`; disponibilidade do projeto ainda não homologada.
- [Structured output](https://ai.google.dev/gemini-api/docs/structured-output): JSON schema e validação adicional no servidor.
- [Cotas](https://ai.google.dev/gemini-api/docs/rate-limits): projeto, RPM/TPM/RPD, meia-noite America/Los_Angeles. Painel do projeto é autoridade sobre cotas observadas.
- [Preços](https://ai.google.dev/gemini-api/docs/pricing): não usar grounding Google nos modelos escolhidos; nenhuma troca automática de modelo.
- [Workers](https://developers.cloudflare.com/workers/platform/limits/), [Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/): 100 mil requests/dia Free, 10 ms CPU por invocação; tempo de rede não é CPU. Medição de CPU em produção é pendência.
- [D1 preços](https://developers.cloudflare.com/d1/platform/pricing/), [limites](https://developers.cloudflare.com/d1/platform/limits/), [batch](https://developers.cloudflare.com/d1/worker-api/d1-database/): 5 milhões linhas lidas/dia, 100 mil escritas/dia, 5 GB totais; limite por banco Free deve ser respeitado. Batch transacional e índices.
- [Vectorize](https://developers.cloudflare.com/vectorize/platform/pricing/): Free disponível, 30 milhões dimensões consultadas/mês e 5 milhões armazenadas; dispensável aqui.
- [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/): SQLite disponível em Free; dispensável aqui.
- [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/): 10 mil neurons/dia Free; dispensável e sem integração.
- [MediaWiki](https://www.mediawiki.org/wiki/API:Search), [rate limits](https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits/FAQ), [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access): leitura pública, User-Agent, timeout, backoff e cache.
- [OpenAlex](https://help.openalex.org/api/authentication/): uso casual sem chave, maior cota com chave gratuita; adiado para evitar mais secret/risco de orçamento.
- [arXiv](https://info.arxiv.org/help/api/tou.html): regras de uso e espaçamento; adiado. [Gutenberg](https://www.gutenberg.org/policy/robot_access.html): página indisponível na consulta (503), scraping não adotado. RSS arbitrário não adotado por SSRF.

## Limitações de contrato

Gratuidade e persistência histórica infinita não podem ser garantidas indefinidamente em cotas finitas. Não existe SLA de execução contínua em serviços Free. Suspender com estado preservado é preferível a cobrança, perda de história ou acontecimentos inventados. Cotas reais, CPU e emergência de personalidade não são verificáveis sem implantação e credenciais.

## Decisões durante implementação

- CSS autoral no lugar de Tailwind: tema pequeno e específico, sem biblioteca adicional de UI; React e Phaser mantidos.
- Workers Static Assets no lugar de Pages separado: frontend e API na mesma origem e um único deployment gratuito, simplificando cookies e CSRF.
- Exportação paginada para não exceder limite de consultas por invocação; restauração grande via SQL D1 nativo.
- Vitest atualizado para 5.1.1 após auditoria identificar vulnerabilidades transitivas na linha 3; Node 24 atende aos requisitos oficiais de migração.
- Referências adicionais consultadas: [Soar semântica](https://soar.eecs.umich.edu/soar_manual/06_SemanticMemory/), [Soar episódica](https://soar.eecs.umich.edu/soar_manual/07_EpisodicMemory/), [Oudeyer/Kaplan](https://www.frontiersin.org/journals/neurorobotics/articles/10.3389/neuro.12.006.2007/full), [Phaser Scenes](https://docs.phaser.io/phaser/concepts/scenes), [Vite](https://vite.dev/guide/), [migração Vitest](https://vitest.dev/guide/migration/).

## Direção visual

Habitat central em uma janela de observação, ameixa #292238, névoa #eee9f2, madeira #b88b68, musgo #a5bc8b, lavanda #b8a2d0 e ouro #dfbd7c. Tipografia de sistema humanista, títulos arredondados; pixels criados por primitivas, sem imagens remotas. Navegação lateral discreta, cenário amplo, caderno lateral de registros. A identidade visual é do ambiente; criatura começa sem identidade pessoal. Evitar métricas e atividades fictícias em estado vazio.

## Decisões da homologação (24/11/2026)

- **Worker como gateway fino + Durable Object executor**: o Worker Free tem 10 ms de CPU e as medições pré-mudança passavam disso (P99 de 12,5–96 ms no HTTP; 13,7 ms no Cron da produção antiga). Agora o Worker só autentica e encaminha. Leituras não entram na fila serial do DO; tarefas, sim.
- **Backup v2 com segmentos em tabela própria** (migração 0007), cadeia validada no selo, restauração idempotente em SQL, retomável e invisível enquanto parcial.
- **Reserva local antes da global**: evita que a homologação esgotada consuma a cota da produção.
- **Resolvedor de entidades** por UUID, id curto ou entityId (bug real revelado por ensaio induzido).
- **Erros de ferramenta com detalhe factual**: resposta à repetição observada nas decisões reais, sem roteirizar comportamento.
- **Piso de 15 min na homologação** para o experimento de 24h caber em 80 Lite/dia locais e 110 chamadas; produção mantém 5 min.
- **Nova criatura descartável para as 24h**: a primeira nasceu com um código anterior, cujo texto de nascimento era o da existência principal, e acumulou tempo acelerado. Foi arquivada (restaurada e verificada em `bunborn-recovery` + arquivos assinados locais). Os contadores de cota da homologação foram preservados.
- Referências revalidadas em 24/11/2026: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).


## Multiprovedor (25/11/2026)

Decisões:
- Nenhum provedor é fixo como principal; o roteamento é determinístico, sem chamada de IA para escolher o modelo.
- Qualidade vem do benchmark do Bunborn, e não de rankings genéricos.
- A NVIDIA fica fora da produção pelos termos de trial.
- Uma decisão continua sendo uma chamada.
- O ritmo de decisões não aumentou.

Detalhes em [COGNITIVE_ROUTING.md](COGNITIVE_ROUTING.md), [AI_PROVIDERS.md](AI_PROVIDERS.md) e [MODEL_BENCHMARKS.md](MODEL_BENCHMARKS.md).

## A World Beyond (01/12/2026)

Fases e dependências:

| Fase | Depende de | Conteúdo |
|---|---|---|
| 1. Diagnóstico | — | Trajetória (backup fea7d950), prompt, memória, ferramentas |
| 2. Conhecimento real | 1 | 15 fontes verificadas, roteamento, leitura em seções, feeds |
| 3. Biblioteca | 2 | Registros `livro`, notas, perguntas, cache de documentos (migração 0012) |
| 4. Mundo exterior | — | Regiões, viagens, descobertas, recursos renováveis, persistência determinística |
| 5. Sentidos | 4 | `shared/senses.ts` |
| 6. Invenções | 4 | Materiais, linguagem declarativa, simulação, construção, uso |
| 7–8. Aplicação e construções | 6 | Testes como evidência, estruturas por etapas com aprovação |
| 9–12. Culinária, aspirações, sonhos, vitrine | 4, 6 | Pratos, aspiração/significado/compartilhar, sonhos marcados |
| 13. Interface | 2–9 | Aba Mundo (mapa, lugar, biblioteca, oficina, descobertas, pessoal), casa vazia quando ela sai |
| 14. Cognição | 2–9 | Contexto compacto, `consultar` sob demanda, prompt sem enquadramento repetido de simulação |
| 16. Homologação | todas | Testes determinísticos, fontes na Cloudflare, modelos reais em cópia descartável, capturas |
| 17. Entrega | 16 | Documentação, backup, migração, implantação |

Restrições mantidas: agente único, sem reset, sem custos, sem modelos locais, nada obrigatório para ela.

## Integridade cognitiva (04/12/2026)

Linha de base a partir do backup assinado `859dfc92` (04/12, 12 363 registros, 1 981 decisões). Metodologia e números em [AUDIT_2026_12_01.md](AUDIT_2026_12_01.md).

Causas-raiz comprovadas com dados e a correção escolhida para cada uma:

| # | Causa comprovada | Correção |
|---|---|---|
| 1 | 27 % das ações recusadas na vida inteira (23 % nas últimas 72 h). Boa parte de `atividade_em_andamento` vinha de ações da **mesma decisão**: a segunda não esperava a primeira e era recusada (ir→beber→ir, criar→diario) | Plano da decisão: uma ação do corpo que encontra uma atividade iniciada por uma ação anterior da mesma decisão **espera** (`adiada`) e é executada quando o corpo fica livre; uma nova decisão pode substituir o plano |
| 2 | `lugar_inadequado` (descansar na janela do estúdio 25×): o contexto listava os objetos só por id, sem o que oferecem | Cada objeto do cômodo traz `oferece`; recusas que descrevem uma **propriedade** do mundo voltam como fatos aprendidos (`aprendido`), indisponibilidades temporárias como `indisponivelAgora` |
| 3 | `nada_novo_para_observar` depois de `ir`: a assinatura da casa ignorava **de onde** ela olha | A assinatura inclui o lugar observado |
| 4 | Pintor (Nemotron, NVIDIA trial): 503, circuit breaker aberto e timeout de 75 s; a revisão não recebia a pintura anterior; ia junto todo o contexto da decisão (~50 KB) | Briefing compacto de pintura (identidade, pedido, versão anterior); pintura que não pode ser feita agora fica **pendente** e o motor tenta de novo quando o pintor está disponível (a mesma chamada que seria gasta, nunca mais de uma por tick) |
| 5 | Diário escrito na mesma decisão de uma ação recusada parecia realização | Anotação de integridade ligada aos resultados reais; a memória episódica do ciclo traz o resultado de cada ação |
| 6 | Colapso de 01/12: limite diário de leituras do D1 (varredura completa, corrigida em 33ed00b) parou todos os ticks por 295 min; volta exatamente às 00:00 UTC; o reconcile aplicou 29 h virtuais | Congelamento por queda já implantado (a0fb618). Novo: quando a **cognição** está indisponível e ela está ociosa, o tempo dela também espera (estado `cognicao_indisponivel`, registrado ao terminar) |
| 7 | A pesquisa parou em 01/12 em todos os modelos (0/808 decisões contra 36/1 173): a criatividade subia ao criar (+8 por obra, +10/h), ficava em ~99 e mandava 86 % das decisões para a categoria `criatividade`; tédio ~0 | Criar descarrega a vontade de criar; descobertas, acontecimentos e pesquisa alimentam a curiosidade; descobertas sem explicação e perguntas abertas aparecem como fatos, com o lugar onde pesquisar é possível |
| 8 | Duas memórias lembradas 1 617 e 1 110 vezes em 1 981 decisões: a pista de recuperação incluía o último diário (mesmos temas) | Pista a partir do presente (lugar, atividade, acontecimentos, plano); habituação mais forte para memórias mostradas em decisões consecutivas |
| 9 | Fragmentos em chinês dentro de textos em português (MiniMax M3.1 Flash) | Detecção determinística de mistura involuntária de escrita; conta como falha de qualidade do modelo, nunca dela |

Não muda: identidade, memórias, obras, interesses, histórico; roteamento multiprovedor; ritmo de decisões; nenhuma chamada de IA adicional.
