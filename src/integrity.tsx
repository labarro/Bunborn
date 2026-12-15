import { useEffect, useState } from 'react';
/**
 * Cognitive Integrity for the observer (04/12). "Agora" tells, in a few discreet lines, what is
 * happening with her: the activity and its time, what she declared, what is still planned, what
 * happened to her last actions and what is in the way. "Execução" separates successes, refusals by
 * category (her choice vs the system), deferred and pending steps, and the novelty of what she lived.
 * Everything comes from /api/integrity (stored records only); a declared thought is never shown as done.
 */
type Now = {
  situacao: string;
  atividade: { kind: string; alvo: string; emAndamento: boolean; minutosReaisRestantes: number; involuntaria: boolean };
  intencaoDeclarada: string | null;
  ultimaDecisaoHaMinutos: number | null;
  proximaDecisaoEmMinutos: number;
  plano: { etapa: string; esperando: string }[];
  pinturasPendentes: { titulo: string; tentativas: number; proxima: number }[];
  ultimoResultado: { acao: string; resultado: string; codigo?: string }[];
  impedimento: { tipo: string; desde: number; codigo: string } | null;
};
type Summary = {
  born: boolean;
  janelaHoras: number;
  agora: Now;
  decisoes: number;
  acoes: number;
  status: Record<string, number>;
  taxa: Record<string, number>;
  recusasPorCategoria: Record<string, { n: number; label: string }>;
  recusasDoSistema: number;
  recusasPorEscolha: number;
  codigos: Record<string, number>;
  porModelo: Record<string, { decisoes: number; acoes: number; recusadas: number }>;
  interrupcoes: { at: number; causa: string; minutosReais: number }[];
  novidade: Record<string, unknown> & { temasDoDiario: { tema: string; entradas: number; fracao: number }[] };
};
const situationLabel: Record<string, string> = {
  pausada: 'Tempo em pausa',
  motor_parado: 'Motor parado: o estado dela não é salvo há mais de 15 minutos. O tempo dela está congelado; veja o Monitoramento',
  cognicao_indisponivel: 'Temporariamente indisponível: os modelos não responderam; o tempo dela espera',
  aguardando_recuperacao: 'Aguardando a recuperação de uma falha',
  dormindo_por_exaustao: 'Dormindo por exaustão (o corpo parou)',
  viajando: 'Viajando',
  dormindo: 'Dormindo',
  descansando: 'Descansando por escolha',
  contemplando: 'Contemplando',
  em_atividade: 'Em atividade',
  aguardando_plano: 'Entre uma etapa e outra do que planejou',
  sem_atividade: 'Sem atividade definida, até a próxima decisão',
  aguardando_decisao: 'Aguardando a próxima decisão',
};
const resultLabel: Record<string, string> = { feita: 'feita', recusada: 'recusada', adiada: 'esperando a anterior', pendente: 'pendente', cancelada: 'cancelada' };
export async function fetchIntegrity(hours = 24): Promise<Summary | null> {
  const r = await fetch('/api/integrity?hours=' + hours, { credentials: 'same-origin' });
  if (!r.ok) return null;
  const v = (await r.json()) as Summary;
  return v.born ? v : null;
}
export function NowPanel({ refreshKey }: { refreshKey: unknown }) {
  const [now, setNow] = useState<Now | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchIntegrity(24).then((v) => alive && setNow(v?.agora ?? null)).catch(() => undefined);
    return () => { alive = false; };
  }, [refreshKey]);
  if (!now) return null;
  return (
    <div className="now-panel" aria-live="polite">
      <span className="note-label">Agora</span>
      <p className="now-situation">{situationLabel[now.situacao] ?? now.situacao}</p>
      <dl>
        {now.atividade.emAndamento ? (
          <>
            <dt>Atividade</dt>
            <dd>{now.atividade.kind} · {now.atividade.alvo} · faltam ~{Math.max(1, now.atividade.minutosReaisRestantes)} min reais</dd>
          </>
        ) : null}
        {now.plano.length ? (
          <>
            <dt>Planejado</dt>
            <dd>{now.plano.map((p) => `${p.etapa} (depois de ${p.esperando})`).join(' → ')}</dd>
          </>
        ) : null}
        {now.pinturasPendentes.length ? (
          <>
            <dt>Pintura pendente</dt>
            <dd>{now.pinturasPendentes.map((p) => `“${p.titulo}” · ${p.tentativas} tentativa(s); o pintor ainda não respondeu`).join('; ')}</dd>
          </>
        ) : null}
        {now.ultimoResultado.length ? (
          <>
            <dt>Última decisão</dt>
            <dd className="now-results">
              {now.ultimoResultado.map((o, i) => (
                <span key={i} className={'result-chip r-' + o.resultado} title={o.codigo ?? ''}>
                  {o.acao}: {resultLabel[o.resultado] ?? o.resultado}
                </span>
              ))}
            </dd>
          </>
        ) : null}
        {now.impedimento ? (
          <>
            <dt>Impedimento</dt>
            <dd>{now.impedimento.tipo === 'cognicao' ? 'Os modelos de IA não responderam' : now.impedimento.tipo} ({now.impedimento.codigo})</dd>
          </>
        ) : null}
      </dl>
      <small>
        {now.ultimaDecisaoHaMinutos !== null ? `Última decisão há ${now.ultimaDecisaoHaMinutos} min` : 'Ainda sem decisões'}
        {now.proximaDecisaoEmMinutos > 0 ? ` · próxima em até ${now.proximaDecisaoEmMinutos} min` : ' · próxima a qualquer momento'}
      </small>
    </div>
  );
}
const pct = (n?: number) => `${(n ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
export function IntegrityPanel() {
  const [hours, setHours] = useState(24);
  const [s, setS] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    void fetchIntegrity(hours).then(setS).catch(() => setFailed(true));
  }, [hours]);
  if (failed) return <p className="muted">Não foi possível carregar os indicadores de execução.</p>;
  if (!s) return <p className="muted">Carregando indicadores de execução…</p>;
  const n = s.novidade as Record<string, number | null>;
  return (
    <section className="integrity-panel">
      <div className="integrity-head">
        <h3>Execução das decisões</h3>
        <div className="segmented" role="group" aria-label="Janela">
          {[24, 72, 168].map((h) => (
            <button key={h} className={h === hours ? 'active' : ''} onClick={() => setHours(h)}>{h === 168 ? '7 dias' : h + ' h'}</button>
          ))}
        </div>
      </div>
      <p className="muted">{s.decisoes} decisões e {s.acoes} ações nas últimas {s.janelaHoras === 168 ? '7 dias' : s.janelaHoras + ' horas'}. Uma ação que esperou a anterior ou ficou pendente conta pelo resultado final, quando já existe.</p>
      <div className="integrity-rates">
        <div><strong>{pct(s.taxa.feitas)}</strong><span>feitas</span></div>
        <div><strong>{pct(s.taxa.recusadas)}</strong><span>recusadas</span></div>
        <div><strong>{pct(s.taxa.adiadas)}</strong><span>ainda esperando</span></div>
        <div><strong>{pct(s.taxa.pendentes)}</strong><span>pendentes</span></div>
        <div><strong>{pct(s.taxa.canceladas)}</strong><span>canceladas</span></div>
      </div>
      <h4>Por que algo não aconteceu</h4>
      <p className="muted">{s.recusasPorEscolha} por escolhas incompatíveis com o momento · {s.recusasDoSistema} por falhas do sistema (nunca atribuídas a ela)</p>
      <ul className="integrity-bars">
        {Object.entries(s.recusasPorCategoria).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => (
          <li key={k}><span>{v.label}</span><meter min={0} max={Math.max(1, s.acoes)} value={v.n} /><b>{v.n}</b></li>
        ))}
      </ul>
      <details>
        <summary>Códigos e modelos</summary>
        <ul className="integrity-codes">{Object.entries(s.codigos).map(([k, v]) => <li key={k}><code>{k}</code> {v}</li>)}</ul>
        <table className="integrity-models">
          <thead><tr><th>Modelo</th><th>Decisões</th><th>Ações</th><th>Recusadas</th></tr></thead>
          <tbody>{Object.entries(s.porModelo).map(([m, v]) => <tr key={m}><td>{m}</td><td>{v.decisoes}</td><td>{v.acoes}</td><td>{v.recusadas}</td></tr>)}</tbody>
        </table>
      </details>
      <h4>O que houve de novo</h4>
      <p className="muted">Observação, não meta: períodos tranquilos também fazem parte de uma existência.</p>
      <dl className="novelty">
        <dt>Descobertas</dt><dd>{n.descobertas}</dd>
        <dt>Pesquisas</dt><dd>{n.pesquisas}</dd>
        <dt>Leituras de documentos</dt><dd>{n.leituras}</dd>
        <dt>Perguntas</dt><dd>{n.perguntasAbertas}</dd>
        <dt>Conceitos declarados</dt><dd>{n.conceitosDeclarados}</dd>
        <dt>Experimentos</dt><dd>{n.hipotesesOuExperimentos}</dd>
        <dt>Invenções</dt><dd>{n.invencoes}</dd>
        <dt>Obras novas</dt><dd>{n.obrasNovas}</dd>
        <dt>Revisões de obras</dt><dd>{n.revisoes}</dd>
        <dt>Projetos que avançaram</dt><dd>{n.projetosAvancados}</dd>
        <dt>Viagens</dt><dd>{n.viagens}</dd>
        <dt>Entradas de diário</dt><dd>{n.diarios} ({n.diariosParecidos} parecidas com uma das 6 anteriores)</dd>
      </dl>
      {s.novidade.temasDoDiario.length ? (
        <p className="muted">Palavras mais presentes no diário: {s.novidade.temasDoDiario.map((t) => `${t.tema} (${Math.round(t.fracao * 100)}%)`).join(', ')}</p>
      ) : null}
      {s.interrupcoes.length ? (
        <>
          <h4>Interrupções</h4>
          <ul className="integrity-codes">{s.interrupcoes.map((i, k) => <li key={k}>{new Date(i.at).toLocaleString('pt-BR')} · {i.causa === 'cognicao_indisponivel' ? 'modelos indisponíveis' : i.causa === 'sistema_fora_do_ar' ? 'sistema fora do ar' : i.causa} · {i.minutosReais} min reais em que o tempo dela esperou</li>)}</ul>
        </>
      ) : null}
    </section>
  );
}
