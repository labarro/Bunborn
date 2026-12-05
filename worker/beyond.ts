// "A World Beyond" (01/12): real knowledge, reading, the regions outside, materials, inventions,
// cooking and personal meaning. Every action here is a possibility, never a task: no quotas, no
// rewards, no penalties. Results come from the world's rules and from real sources only.
import { type Action, type RecordEntry, type State, clamp, bodySnapshot } from '../shared/domain';
import { regions, regionIds, route, travelMinutes, available, explore, initialWorld, skyReport, edges, type RegionId, type WorldState } from '../shared/regions';
import { materials, preparations } from '../shared/materials';
import { simulate, componentTypes, type InventionSpec } from '../shared/inventions';
import { cook } from '../shared/cooking';
import { structureTypes } from '../shared/structures';
import { sense, taste } from '../shared/senses';
import { roomAt } from '../shared/house';
import { growth, species } from '../shared/world';
import { search, openDocument, loadChapter, readFeed, routeFeed, docFromUrl, docIdPattern, sources, feeds, type SourceId } from './knowledge';
import { Store, ToolError, entry } from './store';

export const beyondTypes = new Set(['construcao', 'ler', 'anotar', 'pergunta', 'biblioteca', 'atualidades', 'consultar', 'viajar', 'explorar', 'coletar', 'preparar', 'inventar', 'cozinhar', 'aspiracao', 'significado', 'compartilhar']);
export const worldOf = (s: State): WorldState => (s.world ??= initialWorld());
export const regionOf = (s: State): RegionId => (s.world?.region as RegionId) ?? 'casa';
/** Tools that need the house (its stations, furniture, garden). Away, they are refused with the distance home. */
export const homeOnly = new Set(['ir', 'mover', 'decorar', 'guardar', 'jardim', 'criar', 'expor', 'tocar', 'experimento', 'cozinhar']);
const readingPlaces: RegionId[] = ['casa', 'biblioteca', 'observatorio', 'museu'];
const researchPlaces: RegionId[] = ['casa', 'biblioteca'];
export function awayError(s: State, what: string) {
  const r = regionOf(s);
  const back = route(r, 'casa');
  return new ToolError('fora_de_casa', { regiao: regions[r].label, note: `você está em ${regions[r].label}; ${what} acontece em casa, a uns ${back?.minutes ?? '?'} minutos de caminhada (viajar casa)` });
}
type Ctx = { s: State; store: Store; now: number; fetcher: typeof fetch; record: (kind: string, content: string, data?: Record<string, unknown>, opts?: Partial<RecordEntry>) => RecordEntry; start: (kind: string, minutes: number, chosen?: string) => void };
/** An activity outside the house: no house route, the spot is a feature of the region. */
function startAway(s: State, kind: string, minutes: number, spot: string) {
  s.activity = { kind, until: Math.max(s.virtualMinutes, s.activity.kind === 'viajar' ? s.activity.until : s.virtualMinutes) + minutes, target: `${regionOf(s)}:${spot}`, intention: s.activity.intention, startNeeds: bodySnapshot(s.needs, s.motives) };
  s.queue = [];
}
function busy(s: State) {
  if (s.activity.until > s.virtualMinutes && ['viajar', 'dormir', 'comer', 'beber', 'higiene'].includes(s.activity.kind))
    throw new ToolError('atividade_em_andamento', { current: s.activity.kind, remainingVirtualMinutes: Math.round(s.activity.until - s.virtualMinutes), note: s.activity.kind === 'viajar' ? 'você ainda está a caminho' : 'termine ou interrompa ' + s.activity.kind + ' antes' });
}
const latestOf = async (store: Store, entityId: string) => store.entity(entityId);
const docEntity = (doc: string) => 'livro:' + doc;
function resolveDoc(ref: string) {
  const r = ref.trim();
  if (docIdPattern.test(r)) return r;
  const fromUrl = docFromUrl(r);
  if (fromUrl) return fromUrl;
  throw new ToolError('documento_invalido', { documento: r.slice(0, 120), note: 'use o campo doc de um resultado de pesquisa, de uma descoberta (livro ou obra), ou o link do resultado' });
}

export async function applyBeyond(a: Action, c: Ctx) {
  const { s, store, now, record } = c;
  const w = worldOf(s);
  const here = regionOf(s);
  switch (a.type) {
    // ── Knowledge: reading, notes, questions, library, news, capabilities ─────────────────────
    case 'ler': {
      if (!readingPlaces.includes(here)) throw new ToolError('sem_lugar_para_ler', { regiao: regions[here].label, note: 'ler acontece em casa (estante), na biblioteca, no observatório ou no museu' });
      busy(s);
      const doc = resolveDoc(a.documento);
      let meta = await store.document(doc);
      if (!meta) {
        let opened;
        try { opened = await openDocument(doc, c.fetcher); } catch (e) { throw new ToolError('documento_indisponivel', { documento: doc, motivo: e instanceof Error ? e.message : 'falha', note: 'a fonte não entregou o documento agora; pode tentar depois ou outra fonte' }); }
        await store.storeDocument(opened.meta, opened.sections, opened.pending ?? [], 0, now);
        meta = await store.document(doc);
      }
      if (!meta) throw new ToolError('documento_indisponivel', { documento: doc });
      const book = await latestOf(store, docEntity(doc));
      const read = new Set<number>(((book?.data.read as number[] | undefined) ?? []));
      const position = a.secao ?? (book ? Math.min(Number(book.data.position ?? 0) + 1, meta.sections - 1 + (meta.pending.length ? 1 : 0)) : 0);
      // A chapter not fetched yet (Wikisource) is brought when the reading reaches it.
      if (position >= meta.sections && meta.pending.length) {
        const [next, ...rest] = meta.pending;
        let more;
        try { more = await loadChapter(next, c.fetcher); } catch (e) { throw new ToolError('documento_indisponivel', { documento: doc, motivo: e instanceof Error ? e.message : 'falha', note: 'o próximo capítulo não veio agora; tente mais tarde' }); }
        await store.storeDocument({ ...meta, author: meta.author ?? undefined, language: meta.language ?? undefined, published: meta.published ?? undefined, note: meta.note ?? undefined }, more, rest, meta.sections, now);
        meta = (await store.document(doc))!;
      }
      if (position >= meta.sections) throw new ToolError('fim_do_documento', { documento: doc, secoes: meta.sections, note: 'não há seção com esse número; a leitura chegou ao fim do que existe' });
      const sec = await store.section(doc, position);
      if (!sec) throw new ToolError('documento_indisponivel', { documento: doc });
      read.add(position);
      const total = meta.sections + meta.pending.length;
      if (here === 'casa') c.start('ler', 25, s.objects.some((o) => o.id === 'estante') ? 'estante' : undefined);
      else startAway(s, 'ler', 25, here === 'biblioteca' ? 'mesa_estudo' : here === 'observatorio' ? 'mapas_ceu' : 'banco_museu');
      record('leitura', `Leu "${sec.title}" de ${meta.title} (seção ${position + 1}${meta.pending.length ? '' : ' de ' + meta.sections}).`, { documento: doc, titulo: meta.title, autoria: meta.author, fonte: sources[meta.source as SourceId]?.label ?? meta.source, licenca: meta.license, url: meta.url, secao: position, tituloSecao: sec.title, totalConhecido: total, texto: sec.text.slice(0, 3200), nota: meta.note ?? undefined }, { origin: 'fonte_externa', category: 'semantica', importance: 0.5, confidence: 0.7 });
      record('livro', meta.title, { documento: doc, titulo: meta.title, autoria: meta.author, fonte: meta.source, url: meta.url, licenca: meta.license, status: position + 1 >= total ? 'concluido' : 'lendo', position, read: [...read].sort((x, y) => x - y).slice(-200), total, colecao: book?.data.colecao ?? null, inicio: book?.data.inicio ?? now, notas: book?.data.notas ?? 0 }, { entityId: docEntity(doc), category: 'trabalho', importance: 0.5 });
      s.motives.tedio = clamp(s.motives.tedio - 6);
      s.motives.curiosidade = clamp(s.motives.curiosidade + 3);
      return;
    }
    case 'anotar': {
      const doc = resolveDoc(a.documento);
      const book = await latestOf(store, docEntity(doc));
      if (!book) throw new ToolError('documento_nao_lido', { documento: doc, note: 'anotações são sobre algo que você abriu com ler' });
      const n = record('anotacao', a.texto, { documento: doc, titulo: book.data.titulo, secao: a.secao, tipo: a.tipo }, { category: a.tipo === 'trecho' ? 'semantica' : 'trabalho', importance: 0.55, associations: [book.id] });
      record('livro', book.content, { ...book.data, notas: Number(book.data.notas ?? 0) + 1 }, { entityId: book.entityId, category: 'trabalho', importance: 0.5 });
      if (a.tipo === 'pergunta') record('pergunta', a.texto.slice(0, 300), { status: 'aberta', origem: doc, anotacao: n.id }, { entityId: 'pergunta:' + n.id.slice(0, 8), category: 'prospectiva', importance: 0.55 });
      return;
    }
    case 'pergunta': {
      const eid = 'pergunta:' + a.id;
      const prev = await latestOf(store, eid);
      if (a.acao === 'abrir') {
        if (!a.texto) throw new ToolError('acao_malformada', { note: 'abrir uma pergunta precisa do texto' });
        record('pergunta', a.texto, { status: 'aberta' }, { entityId: eid, category: 'prospectiva', importance: 0.55 });
      } else {
        if (!prev) throw new ToolError('pergunta_inexistente', { id: a.id, note: 'não há pergunta aberta com esse id' });
        record('pergunta', prev.content, { ...prev.data, status: a.acao === 'responder' ? 'respondida' : 'abandonada', resposta: a.resposta ?? undefined }, { entityId: eid, category: 'prospectiva', importance: 0.5 });
      }
      return;
    }
    case 'biblioteca': {
      const doc = resolveDoc(a.documento);
      const book = await latestOf(store, docEntity(doc));
      if (a.acao === 'recomendar') {
        const title = (book?.data.titulo as string | undefined) ?? (await store.document(doc))?.title;
        if (!title) throw new ToolError('documento_nao_lido', { documento: doc, note: 'recomende algo que você abriu' });
        record('recomendacao', `Recomenda ao observador: ${title}${a.nota ? ' — ' + a.nota : ''}`, { documento: doc, titulo: title, nota: a.nota, url: book?.data.url }, { category: 'trabalho', importance: 0.5 });
        return;
      }
      if (!book && a.acao !== 'guardar') throw new ToolError('documento_nao_lido', { documento: doc, note: 'esse documento ainda não está na sua biblioteca' });
      const meta = book ? null : await store.document(doc);
      if (!book && !meta) throw new ToolError('documento_nao_lido', { documento: doc, note: 'abra com ler primeiro, ou guarde algo que você já viu em uma pesquisa' });
      const base = book?.data ?? { documento: doc, titulo: meta!.title, autoria: meta!.author, fonte: meta!.source, url: meta!.url, licenca: meta!.license, position: -1, read: [], total: meta!.sections, notas: 0, inicio: now };
      const status = a.acao === 'guardar' ? (book?.data.status ?? 'na_estante') : a.acao === 'concluir' ? 'concluido' : a.acao === 'abandonar' ? 'abandonado' : a.acao === 'retomar' ? 'lendo' : (book?.data.status ?? 'na_estante');
      record('livro', String(base.titulo), { ...base, status, colecao: a.acao === 'colecao' ? a.colecao : (base.colecao ?? a.colecao ?? null), nota: a.nota ?? base.nota }, { entityId: docEntity(doc), category: 'trabalho', importance: 0.5 });
      return;
    }
    case 'atualidades': {
      if (!researchPlaces.includes(here)) throw new ToolError('sem_acesso_externo', { regiao: regions[here].label, note: 'notícias do mundo real se consultam em casa (terminal) ou na biblioteca' });
      busy(s);
      const feed = a.fonte ?? routeFeed(a.tema);
      let items;
      try { items = await readFeed(feed, a.tema, c.fetcher); } catch (e) { throw new ToolError('fonte_indisponivel', { fonte: feeds[feed].label, motivo: e instanceof Error ? e.message : 'falha' }); }
      if (here === 'casa') c.start('pesquisar', 15); else startAway(s, 'pesquisar', 15, 'mesa_estudo');
      record('pesquisa', `Notícias do mundo real (${feeds[feed].label})${a.tema ? ' sobre ' + a.tema : ''}: ${items.length} item(ns).`, { query: a.tema ?? 'novidades', source: feed, feed: true, license: feeds[feed].license, ...(a.tema && items.length && items[0].matched === false ? { semItensSobreOTema: true } : {}), results: items.map((x) => ({ title: x.title, url: x.url, excerpt: x.summary, published: x.published, accessedAt: now, source: feed })), note: 'datas de publicação reais; o mundo real não é o mundo dela' });
      s.motives.curiosidade = clamp(s.motives.curiosidade + 2);
      return;
    }
    case 'consultar': {
      record('leitura', `Consultou: ${a.topico}.`, { consulta: a.topico, resultado: capabilities(s, a.topico) }, { origin: 'motor', category: 'trabalho', importance: 0.2 });
      return;
    }
    // ── The world outside ─────────────────────────────────────────────────────────────────────
    case 'viajar': {
      const to = a.destino as RegionId;
      if (!w.known.includes(to)) throw new ToolError('lugar_desconhecido', { destino: to, note: 'você ainda não sabe como chegar lá; explorar outros lugares revela caminhos' });
      if (to === here) throw new ToolError('ja_esta_ai', { destino: regions[to].label });
      if (s.activity.until > s.virtualMinutes && ['dormir', 'viajar'].includes(s.activity.kind)) busy(s);
      const r = route(here, to)!;
      const minutes = travelMinutes(r.minutes, s.virtualMinutes, s.needs.energia ?? 100);
      w.travel = { from: here, to, departed: s.virtualMinutes, arrives: s.virtualMinutes + minutes, via: r.via };
      s.activity = { kind: 'viajar', until: s.virtualMinutes + minutes, target: 'viagem:' + to, intention: s.activity.intention, startNeeds: bodySnapshot(s.needs, s.motives) };
      s.queue = [];
      record('viagem', `Saiu de ${regions[here].label} rumo a ${regions[to].label} (${minutes} min virtuais a pé, por ${r.via.map((x) => regions[x].label).join(' → ')}).`, { from: here, to, minutes, via: r.via, path: edges.filter((e) => r.via.includes(e.a) && r.via.includes(e.b)).map((e) => e.path) });
      return;
    }
    case 'explorar': {
      if (here === 'casa') throw new ToolError('nada_a_explorar', { note: 'a casa você já conhece; explorar é para os lugares de fora (viajar)' });
      busy(s);
      const reg = regions[here];
      // A spot by id or by its name; the region itself means anywhere in it.
      const fold = (x: string) => x.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
      const spotOf = (q: string) => reg.features.find((f) => f.id === q || fold(f.label) === fold(q) || fold(f.label).includes(fold(q)));
      if (a.local && fold(a.local) !== fold(reg.label) && a.local !== here && !spotOf(a.local)) throw new ToolError('local_inexistente', { local: a.local, locais: reg.features.map((f) => f.id) });
      a.local = a.local && spotOf(a.local) ? spotOf(a.local)!.id : null;
      startAway(s, 'explorar', 30, a.local ?? reg.features[0]?.id ?? 'entrada');
      w.at = a.local ?? undefined;
      const r = explore(here, w, s.virtualMinutes, a.local);
      const d = r.found ?? r.repeat;
      if (!d) { record('exploracao', `Explorou ${a.local ? reg.features.find((f) => f.id === a.local)!.label : reg.label}: nada de novo agora.`, { regiao: here, local: a.local, nada: true }, { importance: 0.2 }); return; }
      if (r.found) w.found[d.id] = s.virtualMinutes;
      const gained: string[] = [];
      if (r.found && d.yields) for (const [m, q] of Object.entries(d.yields)) { w.materials[m] = (w.materials[m] ?? 0) + q; gained.push(`${q} ${materials[m].label}`); }
      if (r.found && d.reveals && !w.known.includes(d.reveals)) w.known.push(d.reveals);
      record('descoberta', `${r.found ? 'Encontrou' : 'Viu de novo'} ${d.label}${gained.length ? ` (guardou ${gained.join(', ')})` : ''}.`, { id: d.id, regiao: here, local: d.at, detalhe: d.detail, primeira: !!r.found, doc: d.doc, revela: r.found ? d.reveals : undefined, obtido: d.yields && r.found ? d.yields : undefined }, { origin: 'simulacao_deterministica', category: 'episodica', importance: r.found ? 0.6 : 0.3 });
      s.motives.curiosidade = clamp(s.motives.curiosidade + (r.found ? 8 : 2));
      if (r.found) s.motives.criatividade = clamp(s.motives.criatividade + 4);
      s.motives.tedio = clamp(s.motives.tedio - 8);
      return;
    }
    case 'coletar': {
      busy(s);
      const reg = regions[here];
      const res = reg.resources.find((r) => r.id === a.recurso || r.material === a.recurso);
      if (!res) throw new ToolError('recurso_inexistente', { recurso: a.recurso, aqui: reg.resources.map((r) => r.id), note: 'esse recurso não existe aqui' });
      const n = available(here, res, w, s.virtualMinutes);
      if (!n) throw new ToolError('recurso_esgotado', { recurso: res.label, note: res.seasons || res.needs ? 'não há agora (depende da estação, da hora ou da chuva), ou já foi colhido e ainda não voltou' : 'já foi colhido e ainda não voltou a crescer' });
      const q = Math.min(n, a.quantidade);
      const key = `${here}:${res.id}`;
      w.taken[key] = [...(w.taken[key] ?? []), ...Array(q).fill(s.virtualMinutes)].slice(-16);
      w.materials[res.material] = (w.materials[res.material] ?? 0) + q;
      if (here === 'casa') c.start('organizar', 5); else startAway(s, 'coletar', 10 + q * 3, res.at);
      record('coleta', `Coletou ${q} ${res.label} (${reg.label}).`, { regiao: here, recurso: res.id, material: res.material, quantidade: q }, { importance: 0.25 });
      return;
    }
    // ── Workshop ──────────────────────────────────────────────────────────────────────────────
    case 'preparar': {
      if (here !== 'oficina') throw new ToolError('fora_da_oficina', { note: 'preparar materiais acontece na bancada da oficina' });
      busy(s);
      const p = preparations[a.receita];
      if (!p) throw new ToolError('receita_inexistente', { receita: a.receita, existentes: Object.keys(preparations) });
      for (const [m, q] of Object.entries(p.from)) if ((w.materials[m] ?? 0) < q * a.vezes) throw new ToolError('material_insuficiente', { precisa: Object.fromEntries(Object.entries(p.from).map(([k, v]) => [k, v * a.vezes])), tem: Object.fromEntries(Object.keys(p.from).map((k) => [k, w.materials[k] ?? 0])) });
      for (const [m, q] of Object.entries(p.from)) w.materials[m] -= q * a.vezes;
      for (const [m, q] of Object.entries(p.to)) w.materials[m] = (w.materials[m] ?? 0) + q * a.vezes;
      startAway(s, 'oficina', 15 * a.vezes, 'bancada');
      record('preparo', `Preparou: ${p.label} (×${a.vezes}).`, { receita: a.receita, vezes: a.vezes, de: p.from, para: p.to }, { importance: 0.3 });
      return;
    }
    case 'inventar':
      return invent(a, c, w, here);
    case 'cozinhar': {
      const items: Record<string, number> = {};
      for (const i of a.ingredientes) items[i.item] = (items[i.item] ?? 0) + i.quantidade;
      for (const [m, q] of Object.entries(items)) if ((w.materials[m] ?? 0) < q) throw new ToolError('ingrediente_insuficiente', { falta: m, tem: w.materials[m] ?? 0, note: 'ingredientes vêm do jardim (colher), da despensa (coletar farinha, sal) e do que se coleta lá fora' });
      const dish = cook(a.nome, items);
      if ('error' in dish) throw new ToolError('receita_invalida', { note: dish.error });
      if ((w.pratos?.length ?? 0) >= 8) throw new ToolError('sem_espaco_para_pratos', { note: 'já há 8 pratos guardados; coma algum antes' });
      for (const [m, q] of Object.entries(items)) w.materials[m] -= q;
      const sabor = taste(dish.flavors, dish.textura);
      const id = 'prato_' + Math.round(s.virtualMinutes).toString(36);
      w.pratos = [...(w.pratos ?? []), { id, nome: dish.nome, fome: dish.fome, sede: dish.sede, harmonia: dish.harmonia, textura: dish.textura, sabor }];
      c.start('cozinhar', 20, 'comida');
      record('receita', `Cozinhou ${dish.nome}: ${sabor} (${dish.nota}).`, { prato: id, ...dish, sabor }, { category: 'procedimental', importance: 0.45 });
      return;
    }
    // ── World building: structures outside, in stages, with real materials ─────────────────────
    case 'construcao': {
      const list = (w.structures ??= []);
      const found = list.find((x) => x.id === a.id);
      const eid = 'construcao:' + a.id;
      if (a.acao === 'projetar') {
        if (found) throw new ToolError('construcao_existente', { id: a.id, note: 'já existe uma construção com esse id' });
        if (!a.tipo) throw new ToolError('acao_malformada', { note: 'projetar precisa do tipo (consultar lugares mostra onde cada um cabe)' });
        const t = structureTypes[a.tipo];
        if (!t.regions.includes(here)) throw new ToolError('lugar_inadequado', { tipo: t.label, note: `${t.label} pode ser construído em: ${t.regions.map((r) => regions[r].label).join(', ')}` });
        if (list.filter((x) => x.status !== 'abandonada').length >= 12) throw new ToolError('construcoes_demais', { note: 'há 12 construções em andamento ou prontas' });
        const st = { id: a.id, tipo: a.tipo, nome: (a.nome ?? t.label).slice(0, 80), regiao: here, stage: 0, status: (t.large ? 'aguardando_aprovacao' : 'em_construcao') as 'aguardando_aprovacao' | 'em_construcao', startedAt: Math.round(s.virtualMinutes) };
        list.push(st);
        record('construcao', `Planejou ${st.nome} (${t.label}) em ${regions[here].label}${t.large ? '; por mudar o mapa do mundo, aguarda a aprovação do observador' : ''}.`, { ...st, etapas: t.stages.map((x) => ({ nome: x.name, materiais: x.needs })) }, { entityId: eid, category: 'trabalho', importance: 0.5 });
        return;
      }
      if (!found) throw new ToolError('construcao_inexistente', { id: a.id, note: 'projete antes com construcao projetar' });
      const t = structureTypes[found.tipo];
      if (a.acao === 'abandonar') { found.status = 'abandonada'; record('construcao', `Deixou de lado ${found.nome}.`, { ...found }, { entityId: eid, category: 'trabalho', importance: 0.35 }); return; }
      if (a.acao === 'retomar') { if (found.status !== 'abandonada') throw new ToolError('nao_abandonada', { note: 'essa construção não foi abandonada' }); found.status = found.stage >= t.stages.length ? 'pronta' : t.large && found.stage === 0 ? 'aguardando_aprovacao' : 'em_construcao'; record('construcao', `Retomou ${found.nome}.`, { ...found }, { entityId: eid, category: 'trabalho', importance: 0.4 }); return; }
      if (found.status === 'aguardando_aprovacao') throw new ToolError('aguardando_aprovacao', { note: 'o observador ainda não aprovou essa construção grande' });
      if (found.status !== 'em_construcao') throw new ToolError('construcao_parada', { status: found.status });
      if (found.regiao !== here) throw new ToolError('longe_da_obra', { note: `a obra fica em ${regions[found.regiao].label}` });
      busy(s);
      const stage = t.stages[found.stage];
      const missing = Object.entries(stage.needs).filter(([m, q]) => (w.materials[m] ?? 0) < q);
      if (missing.length) throw new ToolError('material_insuficiente', { etapa: stage.name, falta: Object.fromEntries(missing.map(([m, q]) => [m, q - (w.materials[m] ?? 0)])) });
      for (const [m, q] of Object.entries(stage.needs)) w.materials[m] -= q;
      found.stage += 1;
      if (found.stage >= t.stages.length) found.status = 'pronta';
      startAway(s, 'construir', 40, 'obra');
      record('construcao', `${found.status === 'pronta' ? 'Terminou' : 'Avançou'} ${found.nome}: etapa ${stage.name}${found.status === 'pronta' ? ' (pronta)' : ` (${found.stage}/${t.stages.length})`}.`, { ...found, etapa: stage.name, gastou: stage.needs }, { entityId: eid, category: 'trabalho', importance: found.status === 'pronta' ? 0.6 : 0.45 });
      return;
    }
    // ── Personal direction, meaning and what she shows ────────────────────────────────────────
    case 'aspiracao': {
      const eid = 'aspiracao:' + a.id;
      const prev = await latestOf(store, eid);
      if (a.acao !== 'declarar' && !prev) throw new ToolError('aspiracao_inexistente', { id: a.id });
      if (a.acao === 'declarar' && !a.texto) throw new ToolError('acao_malformada', { note: 'declarar uma aspiração precisa do texto' });
      record('aspiracao', a.texto ?? prev!.content, { status: a.acao === 'abandonar' ? 'abandonada' : 'ativa', versao: Number(prev?.data.versao ?? 0) + 1, anterior: prev?.content }, { entityId: eid, category: 'prospectiva', importance: 0.6, associations: 'evidence' in a ? a.evidence : [] });
      return;
    }
    case 'significado': {
      const target = await findTarget(s, store, a.alvo);
      if (!target) throw new ToolError('alvo_inexistente', { alvo: a.alvo, note: 'um objeto da casa, uma obra, uma invenção, um livro aberto ou uma descoberta' });
      record('significado', a.texto, { alvo: a.alvo, tipo: target.type, rotulo: target.label }, { category: 'afetiva', importance: 0.6, associations: [...a.evidence] });
      return;
    }
    case 'compartilhar': {
      const target = await findTarget(s, store, a.alvo);
      if (!target || target.type === 'objeto') throw new ToolError('alvo_inexistente', { alvo: a.alvo, note: 'uma obra, uma invenção, um livro ou uma descoberta' });
      record('vitrine', `Escolheu mostrar aos visitantes: ${target.label}${a.nota ? ' — ' + a.nota : ''}`, { alvo: a.alvo, tipo: target.type, rotulo: target.label, nota: a.nota }, { category: 'trabalho', importance: 0.4 });
      return;
    }
  }
}

async function findTarget(s: State, store: Store, ref: string): Promise<{ type: string; label: string } | null> {
  const o = [...s.objects, ...(s.house?.inventory ?? [])].find((x) => x.id === ref);
  if (o) return { type: 'objeto', label: o.label };
  for (const [kind, eid] of [['artefato', ref], ['artefato', 'artefato:' + ref], ['invencao', 'invencao:' + ref], ['invencao', ref], ['livro', 'livro:' + ref], ['livro', ref]] as const) {
    const e = await store.entity(eid);
    if (e?.kind === kind) return { type: kind === 'artefato' ? 'obra' : kind, label: e.content };
  }
  const w = s.world;
  if (w && ref in w.found) { for (const r of regionIds) { const d = regions[r].discoverables.find((x) => x.id === ref); if (d) return { type: 'descoberta', label: d.label }; } }
  return null;
}

// ── Inventions: design → build in stages → test → use; nothing works unless the simulation says so ──
async function invent(a: Extract<Action, { type: 'inventar' }>, c: Ctx, w: WorldState, here: RegionId) {
  const { s, store, record } = c;
  const eid = 'invencao:' + a.id;
  const prev = await store.entity(eid);
  const save = (content: string, data: Record<string, unknown>, importance = 0.5) => record('invencao', content, data, { entityId: eid, category: 'trabalho', importance });
  if (a.acao === 'projetar') {
    if (!a.projeto) throw new ToolError('acao_malformada', { note: 'projetar precisa do projeto (nome, finalidade, componentes, conexoes)' });
    if (prev && ['construida', 'em_construcao'].includes(String(prev.data.status))) throw new ToolError('invencao_ja_construida', { note: 'desmonte antes de mudar o projeto, ou projete com outro id' });
    const sim = simulate(a.projeto);
    save(a.projeto.nome, { spec: a.projeto, sim, status: 'projeto', versao: Number(prev?.data.versao ?? 0) + 1, built: 0, anterior: prev?.id }, 0.55);
    return;
  }
  if (!prev) throw new ToolError('invencao_inexistente', { id: a.id, note: 'projete antes com inventar projetar' });
  const spec = prev.data.spec as InventionSpec;
  const sim = simulate(spec);
  if (a.acao === 'abandonar') { save(prev.content, { ...prev.data, status: 'abandonada' }, 0.4); return; }
  if (a.acao === 'construir') {
    if (here !== 'oficina') throw new ToolError('fora_da_oficina', { note: 'construir acontece na bancada da oficina' });
    busy(s);
    if (!sim.valid) throw new ToolError('projeto_invalido', { problemas: sim.problems, note: 'revise o projeto (inventar projetar com o mesmo id)' });
    if (prev.data.status === 'construida') throw new ToolError('ja_construida', { note: 'já está pronta' });
    const done = Number(prev.data.built ?? 0);
    const batch = spec.componentes.slice(done, done + 4);
    const need: Record<string, number> = {};
    for (const comp of batch) need[comp.material] = (need[comp.material] ?? 0) + comp.tamanho;
    const missing = Object.entries(need).filter(([m, q]) => (w.materials[m] ?? 0) < q);
    if (missing.length) throw new ToolError('material_insuficiente', { falta: Object.fromEntries(missing.map(([m, q]) => [m, q - (w.materials[m] ?? 0)])), etapa: batch.map((x) => x.id), note: 'materiais vêm de coletar (lugares de fora, estoque da oficina) e de preparar' });
    for (const [m, q] of Object.entries(need)) w.materials[m] -= q;
    const built = done + batch.length;
    const finished = built >= spec.componentes.length;
    startAway(s, 'construir', 20 + batch.length * 10, 'bancada');
    if (finished) {
      const color = spec.componentes.find((x) => x.cor)?.cor ?? materials[spec.componentes[0].material].color;
      const offers = [...(sim.works.includes('som') ? ['tocar'] : []), ...(sim.works.includes('armazenamento') ? ['expor'] : [])];
      const obj = { id: 'inv_' + a.id, label: spec.nome.slice(0, 60), kind: 'invencao', color, x: 0, y: 0, w: sim.footprint.w, h: sim.footprint.h, inventionId: eid, ...(offers.length ? { offers } : {}), ...(sim.works.includes('luz') ? { glow: Number(sim.measures.raio_luz) } : {}), ...(sim.works.includes('agua') ? { reach: Number(sim.measures.alcance_agua) } : {}) };
      s.house ??= { version: 2 };
      s.house.inventory = [...(s.house.inventory ?? []).filter((o) => o.id !== obj.id), obj].slice(-40);
      save(spec.nome, { ...prev.data, sim, status: 'construida', built, objeto: obj.id }, 0.65);
      record('habitat', `Terminou de construir ${spec.nome}; está guardada e pode ser colocada em casa (mover ${obj.id}).`, { object: obj, inventionId: eid });
    } else save(spec.nome, { ...prev.data, sim, status: 'em_construcao', built }, 0.55);
    return;
  }
  const obj = [...s.objects, ...(s.house?.inventory ?? [])].find((o) => o.inventionId === eid);
  if (a.acao === 'testar') {
    if (here !== 'oficina' && !(here === 'casa' && obj)) throw new ToolError('sem_lugar_de_teste', { note: 'testar acontece na área de testes da oficina, ou em casa com a invenção construída' });
    const placed = s.objects.find((o) => o.inventionId === eid);
    const effects: string[] = [];
    if (placed && sim.works.includes('luz')) { const beds = s.objects.filter((o) => o.kind === 'canteiro' && Math.max(Math.abs(o.x - placed.x), Math.abs(o.y - placed.y)) <= (placed.glow ?? 0)).map((o) => o.id); effects.push(`ilumina ${beds.length ? 'os canteiros ' + beds.join(', ') : 'em volta (nenhum canteiro no alcance)'}`); }
    if (placed && sim.works.includes('agua')) { const beds = s.objects.filter((o) => o.kind === 'canteiro' && Math.max(Math.abs(o.x - placed.x), Math.abs(o.y - placed.y)) <= (placed.reach ?? 0)).map((o) => o.id); effects.push(`a água alcança ${beds.length ? beds.join(', ') : 'nenhum canteiro daqui'}`); }
    record('teste_invencao', `Testou ${spec.nome}: ${sim.valid ? (sim.works.length ? 'funciona como ' + sim.works.join(', ') : 'fica de pé, mas não faz nada além disso') : 'falhou'}${sim.concept.length ? '; não funcionou: ' + sim.concept.join('; ') : ''}.`, { invencao: eid, valid: sim.valid, works: sim.works, problems: sim.problems, concept: sim.concept, measures: sim.measures, efeitos: effects, construida: prev.data.status === 'construida', colocada: !!placed }, { origin: 'simulacao_deterministica', category: 'procedimental', importance: 0.5, associations: [prev.id] });
    return;
  }
  if (a.acao === 'usar') {
    if (here !== 'casa') throw awayError(s, 'usar uma invenção');
    const placed = s.objects.find((o) => o.inventionId === eid);
    if (!placed) throw new ToolError('invencao_nao_colocada', { note: 'coloque-a na casa primeiro (mover com o id do objeto)' });
    if (sim.works.includes('agua')) {
      const last = (w.taken['inv:' + a.id] ?? []).at(-1) ?? -Infinity;
      if (s.virtualMinutes - last < 240) throw new ToolError('reservatorio_vazio', { note: 'o reservatório ainda está enchendo (4 horas virtuais entre usos)' });
      const beds = s.objects.filter((o) => o.kind === 'canteiro' && Math.max(Math.abs(o.x - placed.x), Math.abs(o.y - placed.y)) <= (placed.reach ?? 0) && s.house?.garden?.[o.id]);
      const target = a.alvo ? beds.filter((b) => b.id === a.alvo) : beds;
      if (!target.length) throw new ToolError('nada_ao_alcance', { note: 'nenhum canteiro plantado no alcance da água', alcance: placed.reach });
      for (const b of target) { const plot = s.house!.garden![b.id]; plot.waterings = [...plot.waterings, s.virtualMinutes].slice(-12); }
      w.taken['inv:' + a.id] = [s.virtualMinutes];
      record('uso_invencao', `Usou ${spec.nome}: regou ${target.map((b) => b.label).join(', ')}.`, { invencao: eid, regou: target.map((b) => b.id) }, { origin: 'simulacao_deterministica', importance: 0.4 });
      c.start('jardinar', 5, target[0].id);
      return;
    }
    if (sim.works.includes('luz')) { record('uso_invencao', `Acendeu ${spec.nome}; ilumina até ${placed.glow} casas em volta.`, { invencao: eid, raio: placed.glow }, { origin: 'simulacao_deterministica', importance: 0.3 }); return; }
    if (sim.works.includes('som')) throw new ToolError('use_tocar', { note: `para tocar, use tocar com objectId ${placed.id} e uma composição sua`, notas: sim.measures.notas });
    record('uso_invencao', `Usou ${spec.nome}${sim.works.length ? ' (' + sim.works.join(', ') + ')' : ''}.`, { invencao: eid, measures: sim.measures }, { origin: 'simulacao_deterministica', importance: 0.3 });
    return;
  }
  // desmontar: the materials come back.
  if (!['oficina', 'casa'].includes(here)) throw new ToolError('fora_de_casa', { note: 'desmontar acontece em casa ou na oficina' });
  if (!['construida', 'em_construcao'].includes(String(prev.data.status))) throw new ToolError('nada_construido', { note: 'não há nada construído para desmontar' });
  const built = spec.componentes.slice(0, Number(prev.data.built ?? 0));
  for (const comp of built) w.materials[comp.material] = (w.materials[comp.material] ?? 0) + comp.tamanho;
  s.objects = s.objects.filter((o) => o.inventionId !== eid);
  if (s.house?.inventory) s.house.inventory = s.house.inventory.filter((o) => o.inventionId !== eid);
  save(prev.content, { ...prev.data, status: 'desmontada', built: 0 }, 0.4);
}

/** Answers to "consultar": what exists, so the full catalogue never rides in every prompt. */
export function capabilities(s: State, topic: string) {
  const w = worldOf(s);
  if (topic === 'fontes') return { pesquisar: Object.entries(sources).map(([id, x]) => `${id}: ${x.label} — ${x.area}, ${x.content} (${x.readable === 'completo' ? 'leitura completa' : x.readable === 'resumo' ? 'só resumos' : 'fichas/metadados'})`), automatico: 'sem source, a pergunta escolhe as fontes', atualidades: Object.entries(feeds).map(([id, x]) => `${id}: ${x.label} — ${x.area}`) };
  if (topic === 'lugares') return { lugares: regionIds.map((r) => ({ id: r, nome: regions[r].label, conhecido: w.known.includes(r), visitado: r in w.visited, ...(w.known.includes(r) ? { descricao: regions[r].description, minutosDaqui: route(regionOf(s), r)?.minutes } : {}) })), construcoes: Object.fromEntries(Object.entries(structureTypes).map(([k, t]) => [k, `${t.label}: ${t.description} Onde: ${t.regions.join(', ')}. Etapas: ${t.stages.map((x) => x.name + (Object.keys(x.needs).length ? ' (' + Object.entries(x.needs).map(([m, q]) => q + ' ' + m).join(', ') + ')' : '')).join(' → ')}${t.large ? '. Grande: precisa da aprovação do observador.' : ''}`])) };
  if (topic === 'materiais') return { tem: w.materials, propriedades: Object.fromEntries(Object.entries(materials).map(([k, m]) => [k, `${m.label}: rigidez ${m.rigidity}, peso ${m.weight}, ${m.watertight ? 'impermeável' : 'não segura água'}${m.hollow ? ', oco' : ''}${m.transparent ? ', transparente' : ''}${m.glows ? ', emite luz' : ''}, ressonância ${m.resonance}; vem de ${m.origin}`])), preparar: Object.fromEntries(Object.entries(preparations).map(([k, p]) => [k, p.label])) };
  if (topic === 'componentes') return { tipos: componentTypes, conexoes: ['fixa', 'eixo', 'tubo', 'apoio', 'tensionada'], regras: ['tudo precisa estar ligado a uma base rígida (rigidez ≥ 0,4) que aguente o peso', 'água: reservatório e tubos impermeáveis e ocos (junco, metal, vidro), ligados por "tubo" até uma saída (alvo: um canteiro)', 'luz: um componente luz de material que emite luz (lamparina, musgo_luminoso); lentes transparentes ampliam', 'som: corda de material ressonante, com conexão "tensionada", sobre uma caixa_ressonancia; ou sino de material muito ressonante', 'alavanca: ligada por "apoio" a um componente apoio; engrenagens: duas ligadas por "eixo", com dentes', 'armazenamento: prateleiras rígidas e recipientes', 'até 16 componentes, tamanho 1 a 4; cada unidade de tamanho gasta uma unidade do material'], exemplo: { nome: 'Sino de vento', finalidade: 'tocar com o vento', componentes: [{ id: 'base', tipo: 'base', material: 'madeira', tamanho: 1 }, { id: 'haste', tipo: 'estrutura', material: 'galho', tamanho: 1 }, { id: 'sino1', tipo: 'sino', material: 'metal', tamanho: 1 }], conexoes: [{ de: 'base', para: 'haste', tipo: 'fixa' }, { de: 'haste', para: 'sino1', tipo: 'fixa' }] } };
  if (topic === 'inventario') return { materiais: w.materials, pratos: w.pratos ?? [], guardados: (s.house?.inventory ?? []).map((o) => ({ id: o.id, nome: o.label, invencao: o.inventionId })) };
  if (topic === 'receitas') return { ingredientes: Object.fromEntries(Object.entries(materials).filter(([, m]) => m.edible).map(([k, m]) => [k, `${m.label}: ${taste(m.edible!.flavors, m.edible!.texture)}; vem de ${m.origin}`])), regra: 'cozinhar junta até 6 ingredientes; o sabor e a harmonia saem das regras do mundo; pratos podem ser levados e comidos em qualquer lugar (atividade comer com objectId do prato)' };
  if (topic === 'biblioteca') return { lugares: 'ler acontece em casa, na biblioteca da vila, no observatório e no museu', como: 'ler com documento = o campo doc de um resultado de pesquisa ou de uma descoberta; secao null continua de onde parou; anotar guarda trechos, interpretações, perguntas e discordâncias' };
  return { mundo: 'viajar, explorar, coletar', conhecimento: 'pesquisar (source opcional), ler, anotar, pergunta, biblioteca, atualidades', oficina: 'preparar, inventar (projetar, construir, testar, usar, desmontar)', casa: 'cozinhar, jardim, criar, tocar, mover, decorar', pessoal: 'aspiracao, significado, compartilhar' };
}

/** What she perceives of where she is: compact, only what is there now. */
export function placeContext(s: State) {
  const w = worldOf(s);
  const here = regionOf(s);
  const reg = regions[here];
  const vm = s.virtualMinutes;
  const traveling = s.activity.kind === 'viajar' && s.activity.until > vm && w.travel;
  const resourcesHere = reg.resources.map((r) => ({ id: r.id, label: r.label, ha: available(here, r, w, vm) })).filter((r) => r.ha > 0);
  const known = w.known.filter((r) => r !== here).map((r) => ({ id: r, nome: regions[r].label, minutos: route(here, r)?.minutes, ...(r in w.visited ? {} : { nuncaVisitado: true }) }));
  return {
    region: here, label: reg.label,
    ...(traveling ? { viajando: { para: regions[w.travel!.to].label, faltamMinutosVirtuais: Math.round(w.travel!.arrives - vm) } } : {}),
    ...(here !== 'casa' ? { description: reg.description, features: reg.features.map((f) => ({ id: f.id, label: f.label, oferece: f.offers })), cuidados: reg.care } : {}),
    ...(here === 'observatorio' ? { ceu: skyReport(vm) } : {}),
    ...((w.structures ?? []).some((x) => x.regiao === here && x.status !== 'abandonada') ? { construcoes: (w.structures ?? []).filter((x) => x.regiao === here && x.status !== 'abandonada').map((x) => ({ id: x.id, nome: x.nome, status: x.status, etapa: `${x.stage}/${structureTypes[x.tipo].stages.length}`, proxima: structureTypes[x.tipo].stages[x.stage]?.needs, oferece: x.status === 'pronta' ? structureTypes[x.tipo].offers : undefined })) } : {}),
    ...(resourcesHere.length ? { recursos: resourcesHere } : {}),
    outrosLugares: known,
    ...(Object.keys(w.materials).some((k) => w.materials[k] > 0) ? { carrega: Object.fromEntries(Object.entries(w.materials).filter(([, v]) => v > 0).slice(0, 14)) } : {}),
    ...(w.pratos?.length ? { pratos: w.pratos.map((p) => ({ id: p.id, nome: p.nome })) } : {}),
  };
}
export function sensesContext(s: State) {
  const here = regionOf(s);
  const inHouse = here === 'casa';
  const room = inHouse ? roomAt(s.position) : null;
  const near = inHouse ? s.objects.filter((o) => roomAt(o).id === room!.id && o.kind !== 'tapete').slice(0, 6).map((o) => o.label.toLocaleLowerCase('pt-BR')) : regions[here].features.map((f) => f.label.toLocaleLowerCase('pt-BR'));
  const blooming = inHouse ? Object.entries(s.house?.garden ?? {}).filter(([bed, p]) => { const o = s.objects.find((x) => x.id === bed); return o && growth(p, s.virtualMinutes).stage >= 3 && ['lavanda', 'girassol', 'morango'].includes(p.species); }).map(([, p]) => species[p.species].label) : [];
  return sense({ vm: s.virtualMinutes, region: here, room: room?.id, outdoor: inHouse ? !!room!.outdoor : regions[here].kind === 'natureza', activity: s.activity.until > s.virtualMinutes ? s.activity.kind : 'nada', near, blooming, needs: s.needs });
}
/** Arrival: the trip ends when the walking activity is over (reconciled time, like any activity). */
export function arrive(s: State): RecordEntry | null {
  const w = s.world;
  if (!w?.travel || s.virtualMinutes < w.travel.arrives) return null;
  const { to } = w.travel;
  const first = !(to in w.visited);
  w.region = to;
  if (first) w.visited[to] = Math.round(w.travel.arrives);
  w.travel = undefined;
  w.at = undefined;
  return entry(s, 'viagem', `Chegou a ${regions[to].label}${first ? ' pela primeira vez' : ''}.`, { to, primeira: first, arrived: true }, { origin: 'simulacao_deterministica', category: 'episodica', importance: first ? 0.6 : 0.3 });
}
/** Away from home, body care follows what the place offers (water, food found there, a dish she carries). */
export function careAway(s: State, activity: string, objectId?: string | null): { target: string; dish?: NonNullable<WorldState['pratos']>[number]; food?: string } {
  const w = worldOf(s);
  const here = regionOf(s);
  const reg = regions[here];
  const dish = w.pratos?.find((p) => p.id === objectId) ?? (activity === 'comer' && here !== 'casa' ? w.pratos?.[0] : undefined);
  if (activity === 'comer') {
    if (dish) return { target: `${here}:prato`, dish };
    if (here === 'casa') return { target: '' };
    const edible = reg.resources.find((r) => materials[r.material]?.edible && available(here, r, w, s.virtualMinutes) > 0);
    const carried = Object.keys(w.materials).find((m) => (w.materials[m] ?? 0) > 0 && materials[m]?.edible && (materials[m].edible!.fome ?? 0) >= 5);
    if (edible) return { target: `${here}:${edible.at}`, food: 'r:' + edible.id };
    if (carried) return { target: `${here}:mochila`, food: 'm:' + carried };
    throw new ToolError('sem_comida_aqui', { regiao: reg.label, note: `não há o que comer em ${reg.label} agora; em casa a comida é sempre gratuita (viajar casa), ou leve um prato cozinhado` });
  }
  if (here === 'casa') return { target: '' };
  const how = (reg.care as Record<string, string | undefined>)[activity];
  const shelter = (w.structures ?? []).find((x) => x.regiao === here && x.status === 'pronta' && structureTypes[x.tipo]?.offers.includes(activity));
  if (shelter) return { target: `${here}:${shelter.id}` };
  if (activity === 'dormir') throw new ToolError('dormir_em_casa', { note: 'dormir de verdade só na cama de casa; aqui dá para descansar' });
  // Observing or resting: any spot of the place that offers it (the riverbank, the pier, a bench).
  const offering = reg.features.filter((x) => x.offers.includes(activity));
  if (!how && !offering.length) throw new ToolError('lugar_inadequado', { regiao: reg.label, note: `${activity} não é possível em ${reg.label}` });
  if (!how) { const chosen = offering.find((x) => x.id === objectId) ?? offering[0]; return { target: `${here}:${chosen.id}` }; }
  const f = reg.features.find((x) => x.offers.includes(activity) || x.label.toLocaleLowerCase('pt-BR').includes(how.split(' ')[0]));
  return { target: `${here}:${objectId && reg.features.some((x) => x.id === objectId) ? objectId : f?.id ?? 'lugar'}` };
}
/** Consumes the food chosen for a meal away from home or a dish anywhere; returns a taste perception. */
export function eat(s: State, choice: ReturnType<typeof careAway>): string | null {
  const w = worldOf(s);
  if (choice.dish) {
    w.pratos = (w.pratos ?? []).filter((p) => p.id !== choice.dish!.id);
    s.needs.fome = clamp(s.needs.fome - choice.dish.fome);
    s.needs.sede = clamp(s.needs.sede - choice.dish.sede);
    s.motives.satisfacao = clamp(s.motives.satisfacao + Math.round(choice.dish.harmonia * 8));
    return `${choice.dish.nome}: ${choice.dish.sabor}`;
  }
  if (choice.food?.startsWith('r:')) {
    const here = regionOf(s);
    const res = regions[here].resources.find((r) => r.id === choice.food!.slice(2))!;
    const key = `${here}:${res.id}`;
    w.taken[key] = [...(w.taken[key] ?? []), s.virtualMinutes].slice(-16);
    const e = materials[res.material].edible!;
    s.needs.fome = clamp(s.needs.fome - e.fome * 2);
    return `${materials[res.material].label}: ${taste(e.flavors, e.texture)}`;
  }
  if (choice.food?.startsWith('m:')) {
    const m = choice.food.slice(2);
    w.materials[m] -= 1;
    const e = materials[m].edible!;
    s.needs.fome = clamp(s.needs.fome - e.fome * 2);
    return `${materials[m].label}: ${taste(e.flavors, e.texture)}`;
  }
  return null;
}
