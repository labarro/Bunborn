# Progresso

Atualizado em 24/11/2026 (UTC). Agente único, sem subagentes. Nascimento permanente **não executado** (reservado ao usuário).

## Homologação Bunborn

### Multiprovedor (25/11)
- [x] Diagnóstico dos 503 do Gemini com dados reais (COGNITIVE_ROUTING.md).
- [x] Chaves da Groq e da NVIDIA guardadas via DPAPI pelo responsável; descoberta real dos catálogos.
- [x] Termos verificados: NVIDIA trial proíbe uso em produção, então fica só em homologação.
- [x] Adaptadores, classificação de erros, circuit breaker persistente, roteador por categoria, orçamento por modelo (TPM/TPD), fallback de até 3 tentativas, rota registrada em cada decisão.
- [x] Benchmark próprio com chamadas reais pelo motor real; homologação por categoria (MODEL_BENCHMARKS.md).
- [x] Correção do contrato das ferramentas: as uniões apareciam como listas, e os modelos compatíveis com OpenAI enviavam `artifact` como lista.
- [x] Painel Provedores (só para o responsável), testes simulados, E2E e homologação remota alternando provedores.

- [x] Handoff e oito documentos lidos; código local revisado contra as versões implantadas.
- [x] Backup v2 corrigido: heartbeat durante o congelamento, perda de entradas em páginas concorrentes, retomada parcial, aplicação concorrente, leituras parciais, limite da UI (100 → 400 MB), canonicalização independente de locale, manifesto estrito.
- [x] Testes novos: backup v2 (6) e funcionalidades (10). Total final: 45 unitários + 6 E2E.
- [x] Orçamento compartilhado: reserva local antes da global (bug que gastava cota da produção).
- [x] Gateway fino + DO para a CPU do Free; DO incluído no E2E local.
- [x] CPU medida antes e depois (GraphQL); limites Free revalidados nos docs oficiais.
- [x] Migração 0007 aplicada aos quatro bancos de existência; deploy do código final na homologação e na produção (produção vazia, `BIRTH_ENABLED=false`).
- [x] Restauração real isolada com dados idênticos.
- [x] Segurança e persistência remotas: 30/30.
- [x] Cenários induzidos de ferramentas reais; bug de resolução de entidades encontrado e corrigido.
- [x] Revisão visual Chromium das URLs reais (desktop/mobile); correções no Monitoramento e no layout.
- [x] Experimento autônomo descartável de 24h iniciado (00:35Z 24/11 → 00:35Z 25/11, teto de 110 chamadas, encerramento automático).
- [x] Projeções de armazenamento com medições reais.
- [x] Documentação atualizada; REPORT.md.
- [x] Observatório público em produção (leitura e mensagens de visitantes com limite; administração só do responsável), migração 0008, 40/40 remotas.
- [x] Secret scan (valores reais + padrões) sem achados.
- [ ] Análise final das 24h (depende do término em 25/11 00:35Z).
- [ ] Verificação com o PC desligado (exige o usuário desligar este computador; script pronto).
- [x] Nascimento permanente feito **pelo usuário** em 2026-11-24 01:13:21Z; botão fechado em seguida.
- [x] Coelho animado (respiração, piscar, orelhas, pulos, poses por atividade) e expressões derivadas do estado simulado.
- [x] "Entenda este registro": explicações em linguagem simples para visitantes.
- [x] README reescrito para o público.
- [x] Destaques, Diário de bordo, contador de visitantes, prévia de compartilhamento, listas do mais recente para o mais antigo.
- [x] Validação por ação (uma ação malformada não descarta a decisão inteira).
- [x] Produção com todo o teto global de IA; a homologação pausada não consome cota.

## A World Beyond (01/12/2026)

- [x] Diagnóstico da trajetória (WORLD.md §1)
- [x] Fontes reais verificadas localmente e na Cloudflare (EXTERNAL_KNOWLEDGE.md); bug de `fetch` só no Worker encontrado e corrigido
- [x] Pesquisa unificada, leitura progressiva, notas, perguntas, biblioteca, atualidades, consultar
- [x] Regiões, viagens, exploração, recursos, descobertas, sentidos, materiais, invenções, culinária, construções, aspirações, significado, vitrine, sonhos
- [x] Aba Mundo e casa vazia quando ela sai; Neural Atlas com os novos tipos
- [x] Testes determinísticos (beyond.test.ts) e homologação cognitiva com modelos reais em cópia descartável (`artifacts/beyond/`)
- [ ] Observação de 24 h, 72 h e 7 dias (`node scripts/beyond-observation.mjs 24 <início>`), que depende do tempo passar

## Integridade cognitiva (04/12/2026)

- [x] Backup completo e assinado da produção antes de tudo (`859dfc92`, 12 363 registros), retomada confirmada
- [x] Linha de base com dados reais e causas comprovadas (AUDIT_2026_12_01.md, `artifacts/integrity/baseline-2026-12-01.json`)
- [x] Resultados estruturados: status por ação, categorias e permanência de recusas, falhas do sistema nunca atribuídas a ela (`shared/outcomes.ts`)
- [x] Plano da decisão: ações do corpo esperam a atividade em andamento (da mesma decisão ou anterior), validade de 6 h, substituição registrada
- [x] Contexto com `oferece`, `aprendido`, `indisponivelAgora`, `pinturasPendentes`, `naoInvestigado`
- [x] Observar de outro ponto de vista não é mais "nada novo"
- [x] Pintura: briefing compacto com a versão anterior nas revisões; pendência com novas tentativas (no máximo uma por tick, nenhuma chamada extra)
- [x] Cognição indisponível com ela ociosa não envelhece o corpo; interrupção registrada com a causa
- [x] Anotação de integridade em textos escritos antes do resultado; memória episódica com o resultado de cada ação
- [x] Dinâmica dos motivos: criar descarrega a vontade de criar; descobertas e acontecimentos alimentam a curiosidade
- [x] Pista de memória a partir do presente; habituação para memórias repetidas
- [x] Mistura involuntária de escrita detectada e tratada como falha do modelo
- [x] AudioContext fechado de forma idempotente; música com piano roll
- [x] Painel "Agora", painel de integridade (24 h/72 h/7 dias), personalidade por evidência, projetos com resultado concreto, interesses com evidências, legenda do mapa, separadores por dia
- [x] Testes determinísticos (`tests/integrity.test.ts`, 47) e testes existentes atualizados: 220 passando
- [x] Homologação com modelos reais na criatura descartável (2 rodadas; a 1ª revelou conflitos entre decisões, corrigidos antes da 2ª)
- [x] Revisão visual em Chromium de 320 a 1920 px, sem erros de console e sem overflow (`scripts/integrity-visual.mjs`)
- [x] Deploy na homologação (3 vezes) e na produção em 2026-12-05T02:17:59Z (versão 47503884), sem migração; a Lumi continuou (dormindo, saúde 100, sem falhas); `/api/integrity` e `/api/personality` públicos respondendo; ponto de partida salvo em `artifacts/integrity/report-production-2026-12-05-02-19.json`
- [ ] Observação de 24 h, 72 h e 7 dias depois do deploy (`node scripts/integrity-report.mjs production <deploy>`), que depende do tempo passar
- [ ] Acervo por formato com histórico de versões e comparação; trajetórias causais no Neural Atlas (próxima etapa)
- [x] `/api/monitor`: contagem por tipo (tabela inteira) calculada no máximo a cada 10 min por isolate

## Incidente e variedade (15/12/2026)

- [x] Parada de 10 dias (05/12 02:24 → 15/12 03:39) diagnosticada: limite de 100 parâmetros do D1 (INCIDENT_2026_12_05.md)
- [x] Correção publicada; ela voltou com saúde 100 e os 10 dias congelados (não vividos)
- [x] Testes locais agora imitam o limite do D1; regressão com 320 recusas
- [x] Pilha de `falha_motor` no log interno
- [x] Roteamento: fim do trinco do projeto antigo; variedade depois de 6 decisões criativas seguidas; modelo diferente do ciclo anterior quando a pontuação é equivalente (antes, "continuidade" mantinha o mesmo)
- [x] Contexto: leituras só das últimas 6 h; pesquisas anteriores como memória
- [x] Painel "Agora" mostra "Motor parado" quando o estado não é salvo há mais de 15 min (antes parecia sono)
- [ ] Observar 24 h, 72 h e 7 dias depois de 15/12
- [x] Monotonia no corpo (repetição aumenta o tédio), vontade de criar volta em horas, troca de modelo com margem 0,2
- [x] Esquema estrito do backup passou a conhecer `plan`, `pendingPaintings`, `cognitiveHold` e `recentKinds` (um backup com pintura pendente não validaria)
- [x] Painel "Agora" redesenhado: estado com ponto colorido, resultados com ✓/✕ e o motivo em português, pintura pendente numa linha, rodapé único
- [ ] Contexto passa de 10 mil tokens: os três modelos da Groq ficam fora pelo limite por minuto
- [ ] Pintor (Nemotron) sem resposta em 75 s repetidas vezes em 15/12 (11 recusas `pintura_indisponivel`)
