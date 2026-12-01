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
