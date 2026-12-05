import { useEffect, useState } from 'react';
/** Personality from evidence (04/12): her words, her free choices, body care apart. See worker/personality.ts. */
type Share = { kind: string; count: number; fraction: number };
type Data = {
  born: boolean;
  declarado: { nome: string | null; descricao: string; tracos: { campo: string; valor: string; versao: number; evidencias: number }[]; mudancas: { at: number; campo: string; valor: string; anterior: string | null }[] };
  interesses: { tema: string; status: string; declaradoEm: number; evidencias: number }[];
  observado: { periodo: { de: number; ate: number; atividades: number } | null; amostra: number; escolhasLivres: Share[]; porPeriodo: Record<string, Share[]>; exemplos: Record<string, { at: number; intention: string }[]>; cuidadosDoCorpo: Record<string, { vezes: number; nivelMedioAoComecar: number }> };
  registrosDeTendencia: { n: number } | null;
  nota: string;
};
const label: Record<string, string> = { diario: 'escrever no diário', criar: 'criar obras', observar: 'observar', descansar: 'descansar', jardinar: 'cuidar do jardim', organizar: 'organizar a casa', pesquisar: 'pesquisar', explorar: 'explorar lugares', coletar: 'coletar', cozinhar: 'cozinhar', tocar: 'tocar música', ler: 'ler documentos', construir: 'construir', oficina: 'trabalhar na oficina' };
const careLabel: Record<string, [string, string]> = { comer: ['Comer', 'fome'], beber: ['Beber água', 'sede'], dormir: ['Dormir', 'sono'], higiene: ['Higiene', 'limpeza'] };
const date = (n: number) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(n);
const pct = (f: number) => Math.round(f * 100) + '%';
export function PersonalityPanel({ onRaw }: { onRaw: () => void }) {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    void fetch('/api/personality', { credentials: 'same-origin' }).then((r) => r.json() as Promise<Data>).then((v) => setD(v.born ? v : null)).catch(() => undefined);
  }, []);
  if (!d) return <p className="muted">Carregando…</p>;
  const o = d.observado;
  const small = o.amostra < 40;
  return (
    <div className="personality">
      <section>
        <h3>Nas palavras dela</h3>
        {d.declarado.descricao ? <blockquote>“{d.declarado.descricao}”</blockquote> : null}
        {d.declarado.tracos.length ? (
          <ul className="trait-list">
            {d.declarado.tracos.map((t) => <li key={t.campo}><span>{t.campo}</span> {t.valor} <small className="muted">versão {t.versao} · {t.evidencias} evidência(s)</small></li>)}
          </ul>
        ) : <p className="muted">Ela ainda não declarou traços.</p>}
        {d.interesses.length ? (
          <>
            <h4>Interesses que ela declarou</h4>
            <ul className="trait-list">
              {d.interesses.map((i) => <li key={i.tema}>{i.tema} <small className="muted">{i.status} · desde {date(i.declaradoEm)} · {i.evidencias} evidência(s) citadas</small></li>)}
            </ul>
          </>
        ) : null}
        {d.declarado.mudancas.length ? (
          <details>
            <summary>Mudanças na identidade ({d.declarado.mudancas.length})</summary>
            <ul className="trait-list">{d.declarado.mudancas.map((m, k) => <li key={k}>{date(m.at)} · {m.campo}: {m.anterior ? `“${m.anterior}” → ` : ''}“{m.valor}”</li>)}</ul>
          </details>
        ) : null}
      </section>
      <section>
        <h3>O que ela escolhe quando está livre</h3>
        <p className="muted">
          Atividades começadas sem nada urgente no corpo, quando outras opções estavam abertas
          {o.periodo ? ` · ${o.amostra} de ${o.periodo.atividades} atividades entre ${date(o.periodo.de)} e ${date(o.periodo.ate)}` : ''}.
          {small ? ' Amostra pequena: nenhuma conclusão.' : ''}
        </p>
        <ul className="choice-bars">
          {o.escolhasLivres.slice(0, 8).map((c) => (
            <li key={c.kind}>
              <span>{label[c.kind] ?? c.kind}</span>
              <span className="bar"><span style={{ width: pct(c.fraction) }} /></span>
              <b>{pct(c.fraction)}</b>
              {o.exemplos[c.kind]?.length ? (
                <details>
                  <summary>exemplos</summary>
                  <ul>{o.exemplos[c.kind].map((e, k) => <li key={k}>{date(e.at)} — “{e.intention}”</li>)}</ul>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
        {Object.keys(o.porPeriodo).length ? (
          <>
            <h4>Por hora do dia (tempo dela)</h4>
            <dl className="novelty">
              {Object.entries(o.porPeriodo).map(([p, list]) => (
                <div key={p} style={{ display: 'contents' }}>
                  <dt>{p}</dt>
                  <dd>{list.map((c) => `${label[c.kind] ?? c.kind} (${c.count})`).join(', ')}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
      </section>
      <section>
        <h3>Cuidados do corpo</h3>
        <p className="muted">Fisiologia simulada, não traço nem preferência.</p>
        <dl className="novelty">
          {Object.entries(o.cuidadosDoCorpo).map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{careLabel[k]?.[0] ?? k}</dt>
              <dd>{v.vezes} vezes · {careLabel[k]?.[1] ?? 'nível'} em média {v.nivelMedioAoComecar} ao começar</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="muted">{d.nota}</p>
      {d.registrosDeTendencia?.n ? <button className="text-button" onClick={onRaw}>Ver os {d.registrosDeTendencia.n} registros de tendência e de identidade</button> : null}
    </div>
  );
}
