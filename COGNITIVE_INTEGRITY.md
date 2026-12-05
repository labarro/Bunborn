# Integridade cognitiva (04/12/2026)

Objetivo: que intenção, ação, resultado e memória da Lumi concordem entre si. Concretamente:

- o que ela tenta é executado, ou a razão de não ter sido fica clara e é classificada;
- o tempo que ela vive é o tempo em que podia agir;
- o que ela escreve não finge resultados que não aconteceram;
- o observador vê tudo isso sem precisar ler código.

Restrições respeitadas:
- a Lumi foi preservada inteira (nome, identidade, memórias, obras, histórico);
- nenhum renascimento;
- nenhuma experiência retroativa inventada;
- nenhum interesse imposto;
- nenhuma regra ou meta nos prompts;
- o mesmo ritmo de decisões e nenhuma chamada de IA a mais;
- multiprovedor preservado;
- custo zero.

## Documentos

| Documento | Conteúdo |
|---|---|
| [AUDIT_2026_12_01.md](AUDIT_2026_12_01.md) | Linha de base com dados reais, causas confirmadas e hipóteses descartadas |
| [ACTION_EXECUTION.md](ACTION_EXECUTION.md) | Status, categorias de recusa, plano da decisão, pintura pendente, anotação de integridade |
| [TEMPORAL_RECONCILIATION.md](TEMPORAL_RECONCILIATION.md) | Queda do sistema, cognição indisponível, matriz de testes |
| [CURIOSITY_AND_LEARNING.md](CURIOSITY_AND_LEARNING.md) | Por que a pesquisa parou, dinâmica dos motivos, eco de memória, conceitos |
| [OBSERVER_EXPERIENCE.md](OBSERVER_EXPERIENCE.md) | Painel Agora, integridade, registros, personalidade, mapa, música |

## Onde está no código

| Peça | Arquivo |
|---|---|
| Taxonomia de resultados e falhas, detecção de mistura de escrita | `shared/outcomes.ts` |
| Plano, pintura pendente, congelamento por cognição, anotação de integridade, contexto (`oferece`, `aprendido`, `indisponivelAgora`, `naoInvestigado`) | `worker/engine.ts` |
| Dinâmica dos motivos | `shared/domain.ts` (`reconcile`), `worker/engine.ts`, `worker/beyond.ts` |
| Briefing de pintura | `worker/engine.ts` (`paintBrief`), `worker/ai/cognition.ts` |
| Indicadores e painel "Agora" | `worker/integrity.ts` → `/api/integrity` |
| Personalidade por evidência | `worker/personality.ts` → `/api/personality` |
| Interface | `src/integrity.tsx`, `src/personality.tsx`, `src/App.tsx`, `src/world/WorldPanel.tsx`, `src/ArtifactView.tsx` |
| Testes | `tests/integrity.test.ts` (47 testes) e os testes existentes atualizados para a nova semântica |

## Observação contínua

```
node scripts/integrity-report.mjs production 2026-12-05T02:17:59Z
```

O comando consulta 24 h, 72 h e 7 dias e salva o resultado em `artifacts/integrity/`, ao lado da linha de base (`baseline-2026-12-01.json`).

Uma janela que ainda não passou desde o deploy é marcada **em andamento**. Os números dessas janelas incluem tempo anterior às correções, então não são declarados como resultado.
