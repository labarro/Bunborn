// The World tab (01/12, "A World Beyond"): map, the place she is in, her library, the workshop, what
// she discovered and what is personal to her. Observation only: nothing here moves or decides for her.
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Compass, Hammer, Map as MapIcon, Sparkles, Star } from 'lucide-react';
import type { State } from '../../shared/domain';
import { regions, regionIds, route, available, type RegionId } from '../../shared/regions';
import { materials } from '../../shared/materials';
import { simulate, type InventionSpec } from '../../shared/inventions';
import { sense } from '../../shared/senses';
import { roomAt } from '../../shared/house';
import { drawMap, MAP_W, MAP_H, regionAt, mapPos } from './mapArt';
import { drawRegion } from './regionArt';
import { drawInvention } from './inventionArt';
import { structureTypes } from '../../shared/structures';
import './world.css';

type Rec = { id: string; entityId: string; content: string; data: Record<string, any>; realAt: number; virtualAt: number };
type Beyond = Record<string, Rec[]> & { generatedAt?: number };
const vmOf = (s: State | null) => (s ? (s.paused ? s.virtualMinutes : s.virtualMinutes + ((Date.now() - s.updatedAt) / 60000) * s.multiplier) : 0);
const when = (ms: number) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const sections = [['mapa', 'Mapa', MapIcon], ['lugar', 'Lugar', Compass], ['biblioteca', 'Biblioteca', BookOpen], ['oficina', 'Oficina', Hammer], ['descobertas', 'Descobertas', Sparkles], ['pessoal', 'Pessoal', Star]] as const;
type Section = (typeof sections)[number][0];

function Canvas({ source, scale = 2, className, onClick, children }: { source: HTMLCanvasElement | null; scale?: number; className?: string; onClick?: (x: number, y: number) => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    c.width = source.width; c.height = source.height;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(source, 0, 0);
  }, [source]);
  return (
    <div className={`world-canvas ${className ?? ''}`} style={{ aspectRatio: source ? `${source.width} / ${source.height}` : undefined, maxWidth: source ? source.width * scale : undefined }}>
      <canvas ref={ref} onClick={(e) => { if (!onClick || !source) return; const r = (e.target as HTMLCanvasElement).getBoundingClientRect(); onClick(((e.clientX - r.left) / r.width) * source.width, ((e.clientY - r.top) / r.height) * source.height); }} />
      {children}
    </div>
  );
}

export default function WorldPanel({ state, onHome, auth = false }: { state: State | null; onHome?: () => void; auth?: boolean }) {
  const [data, setData] = useState<Beyond>({});
  const [loaded, setLoaded] = useState(false);
  const w = state?.world;
  const here = (w?.region as RegionId) ?? 'casa';
  const [section, setSection] = useState<Section>(here !== 'casa' ? 'lugar' : 'mapa');
  const [picked, setPicked] = useState<RegionId>(here !== 'casa' ? here : 'floresta');
  const [vm, setVm] = useState(() => vmOf(state));
  useEffect(() => { setVm(vmOf(state)); const t = setInterval(() => setVm(vmOf(state)), 15000); return () => clearInterval(t); }, [state]);
  useEffect(() => {
    let live = true;
    const load = () => fetch('/api/beyond').then((r) => (r.ok ? r.json() : {})).then((d) => { if (live) { setData(d as Beyond); setLoaded(true); } }).catch(() => setLoaded(true));
    void load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, []);
  const traveling = !!(state && w?.travel && state.activity.kind === 'viajar' && state.activity.until > vm);
  const progress = traveling && w?.travel ? (vm - w.travel.departed) / Math.max(1, w.travel.arrives - w.travel.departed) : null;
  if (!state) return <div className="empty"><h3>O mundo aguarda o nascimento.</h3></div>;
  return (
    <div className="world">
      <div className="world-status" aria-live="polite">
        {traveling && w?.travel ? (
          <span><b>A caminho de {regions[w.travel.to as RegionId].label}</b> · faltam {Math.max(0, Math.round(w.travel.arrives - vm))} min virtuais a pé</span>
        ) : here === 'casa' ? (
          <span>Ela está <b>em casa</b>{onHome ? <> · <button className="text-button" onClick={onHome}>ver a casa</button></> : null}</span>
        ) : (
          <span>Ela está em <b>{regions[here].label}</b> · {route(here, 'casa')?.minutes} min a pé de casa</span>
        )}
      </div>
      <nav className="world-tabs" aria-label="Seções do mundo">
        {sections.map(([id, label, Icon]) => (
          <button key={id} className={section === id ? 'on' : ''} onClick={() => setSection(id)}><Icon size={14} /> {label}</button>
        ))}
      </nav>
      {section === 'mapa' ? <MapSection state={state} vm={vm} progress={progress} data={data} onOpen={(r) => { setPicked(r === 'casa' ? (here !== 'casa' ? here : 'floresta') : r); setSection('lugar'); }} /> : null}
      {section === 'lugar' ? <PlaceSection state={state} vm={vm} picked={picked} setPicked={setPicked} data={data} onHome={onHome} auth={auth} /> : null}
      {section === 'biblioteca' ? <LibrarySection data={data} loaded={loaded} /> : null}
      {section === 'oficina' ? <WorkshopSection state={state} data={data} loaded={loaded} /> : null}
      {section === 'descobertas' ? <DiscoveriesSection data={data} loaded={loaded} /> : null}
      {section === 'pessoal' ? <PersonalSection data={data} loaded={loaded} /> : null}
      <p className="world-note">O mundo de fora é calculado pelas regras da simulação a partir do relógio virtual e do que ela fez; nada aparece sem existir no mundo, e o observador não controla os passos dela.</p>
    </div>
  );
}

function MapSection({ state, vm, progress, data, onOpen }: { state: State; vm: number; progress: number | null; data: Beyond; onOpen: (r: RegionId) => void }) {
  const w = state.world;
  const map = useMemo(() => drawMap(w, vm, progress), [w, Math.floor(vm / 10), progress === null ? -1 : Math.round(progress * 40)]);
  const [sel, setSel] = useState<RegionId | null>((w?.region as RegionId) ?? 'casa');
  const known = new Set(w?.known ?? ['casa', 'floresta', 'campos', 'oficina']);
  const found = (data.descoberta ?? []).filter((d) => d.data.primeira);
  return (
    <div className="world-map-wrap">
      <Canvas source={map} scale={3} className="world-map" onClick={(x, y) => setSel(regionAt(x, y, w))}>
        {regionIds.filter((r) => known.has(r)).map((r) => (
          <button key={r} className={`map-label ${sel === r ? 'on' : ''} ${r === ((w?.region as RegionId) ?? 'casa') ? 'here' : ''} ${r === 'casa' || (w && r in w.visited) ? '' : 'unvisited'}`} style={{ left: `${(mapPos[r].x / MAP_W) * 100}%`, top: `${((mapPos[r].y + 10) / MAP_H) * 100}%` }} onClick={() => setSel(r)}>{regions[r].label}</button>
        ))}
      </Canvas>
      <ul className="map-legend" aria-label="Legenda do mapa">
        <li><i className="here" />onde ela está: {regions[(w?.region as RegionId) ?? 'casa'].label}</li>
        <li><i className="visited" />visitado ({regionIds.filter((r) => r !== 'casa' && w && r in w.visited).length})</li>
        <li><i className="unvisited" />conhecido, nunca visitado ({regionIds.filter((r) => r !== 'casa' && known.has(r) && !(w && r in w.visited)).length})</li>
        <li><i className="unknown" />ainda desconhecido ({regionIds.filter((r) => !known.has(r)).length}, aparece quando ela descobre)</li>
      </ul>
      <aside className="world-card">
        {sel && known.has(sel) ? (
          <>
            <h3>{regions[sel].label}</h3>
            <p className="muted">{sel === 'casa' ? 'o lar dela' : w && sel in w.visited ? 'visitado' : 'conhecido, nunca visitado'}{sel !== (w?.region ?? 'casa') ? ` · ${route((w?.region as RegionId) ?? 'casa', sel)?.minutes} min a pé daqui` : ' · ela está aqui'}</p>
            <p>{regions[sel].description}</p>
            {sel !== 'casa' ? (
              <>
                <strong>Recursos agora</strong>
                <ul className="chips">{regions[sel].resources.map((r) => { const n = w ? available(sel, r, w, vm) : r.stock; return <li key={r.id} className={n ? '' : 'off'}><i style={{ background: materials[r.material].color }} />{r.label}: {n}</li>; })}</ul>
                <strong>Descobertas dela aqui</strong>
                {found.filter((d) => d.data.regiao === sel).length ? <ul className="plain">{found.filter((d) => d.data.regiao === sel).map((d) => <li key={d.id}>{d.content.replace(/^Encontrou /, '')}</li>)}</ul> : <p className="muted">Nenhuma ainda.</p>}
                <button className="text-button" onClick={() => onOpen(sel)}>Ver o lugar</button>
              </>
            ) : null}
          </>
        ) : <p className="muted">Lugares cobertos de névoa ainda não são conhecidos por ela; aparecem quando ela descobre um caminho.</p>}
      </aside>
    </div>
  );
}

function PlaceSection({ state, vm, picked, setPicked, data, onHome, auth }: { state: State; vm: number; picked: RegionId; setPicked: (r: RegionId) => void; data: Beyond; onHome?: () => void; auth?: boolean }) {
  const [decided, setDecided] = useState<Record<string, string>>({});
  const decide = async (id: string, approve: boolean) => { const r = await fetch('/api/structures/decide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, approve }) }); setDecided((d) => ({ ...d, [id]: r.ok ? (approve ? 'aprovada' : 'recusada') : 'falhou' })); };
  const w = state.world;
  const here = (w?.region as RegionId) ?? 'casa';
  const known = (w?.known ?? ['casa', 'floresta', 'campos', 'oficina']) as RegionId[];
  const firstKnown = known.find((r) => r !== 'casa') ?? 'floresta';
  const show: RegionId = picked === 'casa' ? (here !== 'casa' ? here : firstKnown) : picked;
  const isHere = show === here;
  const target = state.activity.target.startsWith(show + ':') ? state.activity.target.split(':')[1] : null;
  const fur = state.identity.traits.aparencia?.value?.match(/^#[0-9a-fA-F]{6}$/) ? state.identity.traits.aparencia.value : '#ece4f1';
  const traveling = state.activity.kind === 'viajar' && state.activity.until > vm;
  const built = (w?.structures ?? []).filter((x) => x.regiao === show && x.status !== 'abandonada');
  const scene = useMemo(() => (drawRegion(show, { vm, rabbitAt: isHere && !traveling ? target ?? regions[show].features[0]?.id : null, fur, sleeping: state.activity.kind === 'dormir', structures: built.map((x) => ({ ...x, total: structureTypes[x.tipo]?.stages.length ?? 1 })) })), [show, Math.floor(vm / 5), isHere, target, fur, traveling, state.activity.kind, JSON.stringify(built)]);
  const senses = useMemo(() => {
    const inHouse = here === 'casa';
    const room = inHouse ? roomAt(state.position) : null;
    return sense({ vm, region: here, room: room?.id, outdoor: inHouse ? !!room!.outdoor : regions[here].kind === 'natureza', activity: state.activity.until > vm ? state.activity.kind : 'nada', near: inHouse ? [] : regions[here].features.map((f) => f.label.toLowerCase()), needs: state.needs });
  }, [here, Math.floor(vm / 30), state]);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="world-place">
      <div className="world-place-head">
        <select value={show} onChange={(e) => setPicked(e.target.value as RegionId)} aria-label="Escolher lugar para ver">
          {known.filter((r) => r !== 'casa').map((r) => <option key={r} value={r}>{regions[r].label}{r === here ? ' (ela está aqui)' : ''}</option>)}
        </select>
        {onHome ? <button className="text-button" onClick={onHome}>Casa</button> : null}
      </div>
      {scene ? (
        <Canvas source={scene.canvas} scale={2} className="world-scene">
          {Object.entries(scene.hotspots).map(([id, h]) => (
            <button key={id} className={`hotspot ${hover === id ? 'on' : ''}`} style={{ left: `${(h.x / scene.canvas.width) * 100}%`, top: `${(h.y / scene.canvas.height) * 100}%` }} onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(id)} onBlur={() => setHover(null)} aria-label={h.label}>
              <span>{h.label}</span>
            </button>
          ))}
        </Canvas>
      ) : <div className="empty"><p>Escolha um lugar conhecido.</p></div>}
      <div className="world-place-info">
        <section>
          <h3>{regions[show].label}</h3>
          <p>{regions[show].description}</p>
          {!isHere ? <p className="muted">Ela não está aqui agora{w && show in w.visited ? '' : ' e nunca veio'}.</p> : traveling ? <p className="muted">Ela está a caminho.</p> : <p>Ela está {target ? <>em <b>{regions[show].features.find((f) => f.id === target)?.label ?? target}</b></> : 'aqui'}, {state.activity.until > vm ? `${state.activity.kind}` : 'sem atividade agora'}.</p>}
        </section>
        {isHere && !traveling ? (
          <section>
            <h4>O que ela percebe (simulado)</h4>
            <ul className="plain senses">{Object.entries(senses).map(([k, v]) => (v as string[]).length ? <li key={k}><b>{k}</b> {(v as string[]).join(' · ')}</li> : null)}</ul>
          </section>
        ) : null}
        {built.length ? (
          <section>
            <h4>Construções dela aqui</h4>
            <ul className="plain">{built.map((x) => <li key={x.id}><b>{x.nome}</b> · {x.status === 'pronta' ? 'pronta' : x.status === 'aguardando_aprovacao' ? 'aguardando aprovação do observador' : 'etapa ' + x.stage + '/' + (structureTypes[x.tipo]?.stages.length ?? '?')}{x.status === 'aguardando_aprovacao' && auth ? (decided[x.id] ? <> · {decided[x.id]}</> : <> · <button className="text-button" onClick={() => void decide(x.id, true)}>aprovar</button> <button className="text-button" onClick={() => void decide(x.id, false)}>recusar</button></>) : null}</li>)}</ul>
          </section>
        ) : null}
        <section>
          <h4>Recursos agora</h4>
          <ul className="chips">{regions[show].resources.map((r) => { const n = w ? available(show, r, w, vm) : 0; return <li key={r.id} className={n ? '' : 'off'}><i style={{ background: materials[r.material].color }} />{r.label}: {n}</li>; })}</ul>
        </section>
        <section>
          <h4>Últimas descobertas aqui</h4>
          {(data.descoberta ?? []).filter((d) => d.data.regiao === show).slice(0, 5).map((d) => <p key={d.id} className="small">{d.content} <span className="muted">· {when(d.realAt)}</span></p>)}
          {!(data.descoberta ?? []).some((d) => d.data.regiao === show) ? <p className="muted">Nada registrado.</p> : null}
        </section>
      </div>
    </div>
  );
}

function LibrarySection({ data, loaded }: { data: Beyond; loaded: boolean }) {
  const books = data.livro ?? [];
  const notes = data.anotacao ?? [];
  const questions = data.pergunta ?? [];
  const recs = data.recomendacao ?? [];
  if (loaded && !books.length && !questions.length) return <div className="empty"><h3>A biblioteca dela ainda está vazia.</h3><p>Quando ela abrir um documento real (pesquisa, uma estante da biblioteca da vila, uma ficha do museu), ele aparece aqui com a origem, a licença e o progresso.</p></div>;
  return (
    <div className="world-grid">
      <section className="world-col">
        <h3>Leituras</h3>
        {books.map((b) => {
          const read = (b.data.read as number[] | undefined)?.length ?? 0;
          const total = Number(b.data.total ?? 0) || 1;
          return (
            <article key={b.id} className="book">
              <h4>{b.content}</h4>
              <p className="muted small">{[b.data.autoria, b.data.fonte, b.data.licenca].filter(Boolean).join(' · ')}</p>
              <div className="progress" aria-label={`${read} de ${total} seções lidas`}><span style={{ width: `${Math.min(100, (read / total) * 100)}%` }} /></div>
              <p className="small">{statusLabel[String(b.data.status)] ?? b.data.status} · {read}/{total} seções{b.data.colecao ? ` · coleção: ${b.data.colecao}` : ''}{b.data.url ? <> · <a href={String(b.data.url)} target="_blank" rel="noopener noreferrer">origem</a></> : null}</p>
              {notes.filter((n) => n.data.documento === b.data.documento).slice(0, 4).map((n) => <p key={n.id} className="note"><span className="tag">{n.data.tipo}</span> {n.content}</p>)}
            </article>
          );
        })}
      </section>
      <section className="world-col">
        <h3>Perguntas</h3>
        {questions.length ? questions.map((q) => <p key={q.id} className="small"><span className={`tag ${q.data.status}`}>{q.data.status}</span> {q.content}{q.data.resposta ? <><br /><i>{String(q.data.resposta)}</i></> : null}</p>) : <p className="muted">Nenhuma registrada.</p>}
        <h3>Recomendações ao observador</h3>
        {recs.length ? recs.map((r) => <p key={r.id} className="small">{r.content} <span className="muted">· {when(r.realAt)}</span></p>) : <p className="muted">Nenhuma ainda.</p>}
      </section>
    </div>
  );
}
const statusLabel: Record<string, string> = { lendo: 'lendo', concluido: 'concluído', abandonado: 'abandonado', na_estante: 'na estante' };

function WorkshopSection({ state, data, loaded }: { state: State; data: Beyond; loaded: boolean }) {
  const w = state.world;
  const inv = (data.invencao ?? []).filter((i) => i.data.spec);
  const tests = data.teste_invencao ?? [];
  const mats = Object.entries(w?.materials ?? {}).filter(([, n]) => n > 0);
  return (
    <div className="world-grid">
      <section className="world-col">
        <h3>Materiais que ela tem</h3>
        {mats.length ? <ul className="chips">{mats.map(([m, n]) => <li key={m} title={materials[m]?.origin}><i style={{ background: materials[m]?.color ?? '#999' }} />{materials[m]?.label ?? m}: {n}</li>)}</ul> : <p className="muted">Nenhum.</p>}
        {w?.pratos?.length ? (<><h3>Pratos guardados</h3><ul className="plain">{w.pratos.map((p) => <li key={p.id}><b>{p.nome}</b> — {p.sabor}</li>)}</ul></>) : null}
        <h3>Receitas</h3>
        {(data.receita ?? []).length ? (data.receita ?? []).slice(0, 8).map((r) => <p key={r.id} className="small">{r.content}</p>) : <p className="muted">Nenhuma ainda.</p>}
      </section>
      <section className="world-col">
        <h3>Invenções</h3>
        {loaded && !inv.length ? <p className="muted">Nenhuma invenção projetada. A oficina fica a 15 min de casa.</p> : null}
        {inv.map((i) => <InventionCard key={i.id} rec={i} tests={tests.filter((t) => t.data.invencao === i.entityId)} />)}
      </section>
    </div>
  );
}
function InventionCard({ rec, tests }: { rec: Rec; tests: Rec[] }) {
  const spec = rec.data.spec as InventionSpec;
  const sim = useMemo(() => simulate(spec), [rec.id]);
  const art = useMemo(() => drawInvention(spec, sim.works), [rec.id]);
  const total = spec.componentes.length;
  return (
    <article className="invention">
      <Canvas source={art} scale={2} className="invention-art" />
      <div>
        <h4>{spec.nome}</h4>
        <p className="small">{spec.finalidade}</p>
        <p className="small muted">{String(rec.data.status).replace('_', ' ')} · {Number(rec.data.built ?? 0)}/{total} componentes construídos · versão {rec.data.versao ?? 1}</p>
        {sim.works.length ? <p className="small">Funciona (verificado pela simulação): {sim.works.map((x) => <span key={x} className="tag ok">{x}</span>)}</p> : <p className="small muted">Nenhuma função confirmada: é um projeto conceitual.</p>}
        {sim.problems.length ? <ul className="plain small warn">{sim.problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
        {sim.concept.length ? <ul className="plain small muted">{sim.concept.map((p) => <li key={p}>não funciona: {p}</li>)}</ul> : null}
        {Object.keys(sim.measures).length ? <p className="small muted">{Object.entries(sim.measures).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' · ')}</p> : null}
        {tests.length ? <p className="small">Testes: {tests.length} · último: {tests[0].content}</p> : null}
      </div>
    </article>
  );
}

function DiscoveriesSection({ data, loaded }: { data: Beyond; loaded: boolean }) {
  const found = data.descoberta ?? [];
  const trips = data.viagem ?? [];
  if (loaded && !found.length && !trips.length) return <div className="empty"><h3>Ela ainda não saiu de casa.</h3><p>A floresta, os campos e a oficina ficam perto. Sair é uma possibilidade, não uma tarefa.</p></div>;
  return (
    <div className="world-grid">
      <section className="world-col">
        <h3>Descobertas</h3>
        {found.map((d) => <p key={d.id} className="small">{d.data.primeira ? <span className="tag ok">primeira vez</span> : <span className="tag">de novo</span>} {d.content} <span className="muted">· {regions[d.data.regiao as RegionId]?.label} · {when(d.realAt)}</span>{d.data.detalhe ? <><br /><i className="muted">{String(d.data.detalhe)}</i></> : null}</p>)}
      </section>
      <section className="world-col">
        <h3>Caminhos</h3>
        {trips.map((t) => <p key={t.id} className="small">{t.content} <span className="muted">· {when(t.realAt)}</span></p>)}
        <h3>Coletas</h3>
        {(data.coleta ?? []).slice(0, 10).map((c) => <p key={c.id} className="small">{c.content}</p>)}
      </section>
    </div>
  );
}

function PersonalSection({ data, loaded }: { data: Beyond; loaded: boolean }) {
  const groups: [string, Rec[], string][] = [
    ['Aspirações', data.aspiracao ?? [], 'Direções que ela declarou, se e quando quis.'],
    ['O que importa para ela', data.significado ?? [], 'Objetos, obras e descobertas aos quais ela atribuiu importância, com evidências.'],
    ['O que ela escolheu mostrar', data.vitrine ?? [], 'A vitrine pública é escolha dela.'],
    ['Sonhos (imaginados, não vividos)', data.sonho ?? [], 'Fragmentos do que ela viveu e leu, recombinados por uma regra durante o sono. Não aconteceram e não são evidência de nada.'],
  ];
  if (loaded && groups.every(([, l]) => !l.length)) return <div className="empty"><h3>Nada pessoal registrado ainda.</h3><p>Aspirações, significados e o que mostrar aos visitantes existem como possibilidades; nada disso é pedido a ela.</p></div>;
  return (
    <div className="world-grid">
      {groups.map(([title, list, hint]) => (
        <section key={title} className="world-col">
          <h3>{title}</h3>
          <p className="muted small">{hint}</p>
          {list.length ? list.map((r) => <p key={r.id} className="small">{r.data.status && r.data.status !== 'ativa' ? <span className="tag">{r.data.status}</span> : null} {r.content} <span className="muted">· {when(r.realAt)}</span></p>) : <p className="muted small">Nenhum.</p>}
        </section>
      ))}
    </div>
  );
}
