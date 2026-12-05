/**
 * Structured results of her actions (Cognitive Integrity, 04/12/2026).
 *
 * Every action of a decision ends in one status. A refusal carries a code, and every code belongs to
 * one category and one permanence, so the observer can tell a decision error from an infrastructure
 * failure, and the engine can tell her what is a property of the world (a window does not offer rest)
 * from what is only unavailable now (a 503 says nothing about whether painting exists).
 *
 * Nothing here is sent to her as a rule or a goal: categories serve diagnosis, and only the facts
 * (what was refused, why, and whether it is permanent) reach her context.
 */
export type OutcomeStatus = 'feita' | 'recusada' | 'adiada' | 'pendente' | 'cancelada' | 'parcial';
export type FailureCategory = 'decisao' | 'argumentos' | 'localizacao' | 'disponibilidade' | 'conflito' | 'infraestrutura' | 'limite' | 'interna';
/** propriedade: a lasting fact about an object/tool; estado: depends on the moment (body, garden, time); temporaria: unavailable now, says nothing about the future. */
export type Permanence = 'propriedade' | 'estado' | 'temporaria';
export type Failure = { category: FailureCategory; permanence: Permanence; /** true when the cause is the system, never her choice */ system: boolean };

const groups: Record<FailureCategory, { permanence: Permanence; system?: boolean; codes: string[] }[]> = {
  conflito: [{ permanence: 'estado', codes: ['atividade_em_andamento', 'sono_involuntario', 'fila_de_atividades_cheia'] }],
  localizacao: [
    { permanence: 'estado', codes: ['fora_de_casa', 'fora_da_oficina', 'longe_da_obra', 'sem_lugar_para_ler', 'sem_lugar_de_teste', 'sem_comida_aqui', 'dormir_em_casa', 'sem_caminho', 'objeto_inacessivel', 'nada_ao_alcance', 'ja_esta_ai'] },
    { permanence: 'propriedade', codes: ['lugar_inadequado', 'destino_inexistente', 'lugar_desconhecido', 'local_inexistente'] },
  ],
  argumentos: [
    {
      permanence: 'propriedade',
      codes: ['acao_malformada', 'evidencia_inexistente', 'formato_indisponivel', 'projeto_invalido', 'receita_invalida', 'decorar_sem_alvo', 'sem_especie', 'experimento_incompleto', 'sem_conclusao', 'etapa_invalida', 'aparencia_invalida', 'conceitos_invalidos', 'exposicao_invalida', 'documento_invalido', 'catalogo_inexistente', 'objeto_inexistente', 'canteiro_inexistente', 'obra_inexistente', 'invencao_inexistente', 'pergunta_inexistente', 'aspiracao_inexistente', 'construcao_inexistente', 'receita_inexistente', 'recurso_inexistente', 'alvo_inexistente', 'experimento_inexistente', 'projeto_inexistente', 'documento_inexistente'],
    },
  ],
  decisao: [
    { permanence: 'propriedade', codes: ['sem_instrumento', 'nao_guardavel', 'sem_cor_mutavel', 'nao_e_musica', 'use_tocar', 'nome_permanente'] },
    {
      permanence: 'estado',
      codes: ['sem_fome', 'sem_sede', 'sem_sono', 'ja_limpa', 'corpo_sem_condicoes', 'ainda_nao_pronta', 'canteiro_vazio', 'canteiro_ocupado', 'nada_novo_para_observar', 'nada_a_explorar', 'recurso_esgotado', 'ingrediente_insuficiente', 'material_insuficiente', 'reservatorio_vazio', 'experimento_ativo', 'experimento_encerrado', 'poucas_medicoes', 'invencao_ja_construida', 'ja_construida', 'construcao_existente', 'construcao_parada', 'nada_construido', 'invencao_nao_colocada', 'aguardando_aprovacao', 'fim_do_documento', 'documento_nao_lido', 'nao_abandonada', 'revisao_sem_alteracao', 'diario_repetido', 'ja_registrado', 'nova_evidencia_necessaria', 'etapa_sem_evidencia', 'conclusao_sem_resultado', 'mudanca_identidade_muito_rapida', 'fato_do_ambiente_sem_origem', 'fonte_nao_consultada', 'relacao_sem_fonte', 'posicao_bloqueia_acesso', 'documento_protegido', 'pesquisa_redirecionamento_recusado'],
    },
  ],
  disponibilidade: [{ permanence: 'temporaria', system: true, codes: ['pintura_indisponivel', 'fonte_indisponivel', 'documento_indisponivel', 'sem_acesso_externo', 'motor_ocupado', 'objeto_indisponivel'] }],
  limite: [{ permanence: 'estado', codes: ['uma_pesquisa_por_ciclo', 'obra_grande_demais', 'construcoes_demais', 'sem_espaco_para_pratos', 'biblioteca_cheia', 'sem_espaco', 'resposta_excessiva'] }],
  infraestrutura: [{ permanence: 'temporaria', system: true, codes: ['falha_validacao_ou_servico', 'fetch_binding_invalido', 'idioma_involuntario', 'cognicao_indisponivel', 'nenhum_modelo_elegivel'] }],
  interna: [],
};
const table = new Map<string, Failure>();
for (const [category, list] of Object.entries(groups) as [FailureCategory, (typeof groups)[FailureCategory]][])
  for (const g of list) for (const code of g.codes) table.set(code, { category, permanence: g.permanence, system: !!g.system || category === 'infraestrutura' || category === 'disponibilidade' });

/** Category of a refusal code. Unknown codes are internal (a bug to investigate), never her fault. */
export function classify(code: string | undefined): Failure {
  if (!code) return { category: 'interna', permanence: 'temporaria', system: true };
  const known = table.get(code);
  if (known) return known;
  if (/^(gemini_|falha|resposta_|fetch_|provider|timeout|http_)/.test(code)) return { category: 'infraestrutura', permanence: 'temporaria', system: true };
  return { category: 'interna', permanence: 'temporaria', system: true };
}
export const failureLabel: Record<FailureCategory, string> = {
  decisao: 'escolha incompatível com o momento',
  argumentos: 'argumentos fora do contrato',
  localizacao: 'lugar ou objeto inadequado',
  disponibilidade: 'recurso temporariamente indisponível',
  conflito: 'conflito com outra atividade',
  infraestrutura: 'falha de infraestrutura',
  limite: 'limite operacional',
  interna: 'falha interna do sistema',
};

/** Actions that occupy her body for a while: in one decision they happen one after another. */
export const bodyActions = new Set(['atividade', 'ir', 'diario', 'criar', 'obra_secao', 'mover', 'decorar', 'guardar', 'jardim', 'tocar', 'experimento', 'pesquisar', 'viajar', 'explorar', 'coletar', 'preparar', 'cozinhar', 'inventar', 'construcao', 'ler']);

/**
 * Involuntary script mixing (04/12): some models drop words of another writing system inside
 * Portuguese sentences ("Depois de期待ar", "照顾这只…"). A run of CJK, Cyrillic, Arabic, Hebrew,
 * Thai or Devanagari characters outside quotes in a mostly Latin text is a model glitch, not a
 * choice: quoted passages ("…", “…”, «…») and texts mostly in another script are left alone.
 */
const foreign = /[Ѐ-ӿ֐-׿؀-ۿऀ-ॿ฀-๿぀-ヿ㐀-䶿一-鿿가-힯]+/gu;
export function involuntaryScript(text: string): string | null {
  if (!text) return null;
  const unquoted = text.replace(/"[^"]*"|“[^”]*”|«[^»]*»|'[^']*'|‘[^’]*’|「[^」]*」|『[^』]*』|\([^)]*\)/g, ' ');
  const runs = unquoted.match(foreign);
  if (!runs) return null;
  const latin = (unquoted.match(/\p{Script=Latin}/gu) ?? []).length;
  const other = runs.join('').length;
  // A text that is mostly another script is deliberate (a poem in Japanese, a quotation).
  if (other > latin) return null;
  return runs.slice(0, 3).join(' ');
}
