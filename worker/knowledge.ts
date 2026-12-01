// External knowledge (01/12, "A World Beyond"): a registry of real, free, keyless sources verified by
// real calls, a deterministic router (no AI call to pick an API), progressive reading of documents
// split into sections, and public news feeds. The model NEVER supplies a URL: it gives a query or a
// document id that this module validates against fixed patterns; hosts and paths are fixed,
// redirects are refused, bodies are bounded and every external text is untrusted data.
import { boundedJson } from './provider';

export type SourceId =
  | 'wikipedia' | 'wikipedia_en' | 'wikidata' | 'wikcionario' | 'wikisource' | 'openlibrary' | 'gutenberg'
  | 'arxiv' | 'crossref' | 'europepmc' | 'doaj' | 'arte_aic' | 'arte_met' | 'commons' | 'nasa_imagens';
export type FeedId = 'nasa_noticias' | 'eso' | 'agencia_brasil' | 'sciencedaily' | 'phys';
export type SourceResult = { title: string; url: string; excerpt: string; accessedAt: number; source: string; doc?: string; author?: string; published?: string; license?: string };

type SourceInfo = { label: string; area: string; content: string; license: string; readable: 'completo' | 'resumo' | 'metadados' };
/** What each source offers, shown to her on request (consultar fontes) and to the observer. */
export const sources: Record<SourceId, SourceInfo> = {
  wikipedia: { label: 'Wikipedia (português)', area: 'conhecimento geral', content: 'artigos enciclopédicos', license: 'CC BY-SA 4.0', readable: 'completo' },
  wikipedia_en: { label: 'Wikipedia (inglês)', area: 'conhecimento geral', content: 'artigos enciclopédicos', license: 'CC BY-SA 4.0', readable: 'completo' },
  wikidata: { label: 'Wikidata', area: 'conhecimento geral', content: 'fatos estruturados sobre entidades', license: 'CC0', readable: 'metadados' },
  wikcionario: { label: 'Wikcionário', area: 'linguagem', content: 'significados, etimologias', license: 'CC BY-SA 4.0', readable: 'completo' },
  wikisource: { label: 'Wikisource (português)', area: 'literatura e história', content: 'obras em domínio público, capítulo por capítulo', license: 'domínio público / CC BY-SA', readable: 'completo' },
  openlibrary: { label: 'Open Library', area: 'literatura', content: 'catálogo de livros (autoria, assuntos, ano)', license: 'dados abertos', readable: 'metadados' },
  gutenberg: { label: 'Project Gutenberg', area: 'literatura', content: 'livros em domínio público (texto integral)', license: 'domínio público nos EUA', readable: 'completo' },
  arxiv: { label: 'arXiv', area: 'ciência', content: 'artigos científicos (resumos)', license: 'resumos com licença do autor', readable: 'resumo' },
  crossref: { label: 'Crossref', area: 'ciência', content: 'metadados de publicações acadêmicas', license: 'metadados abertos', readable: 'resumo' },
  europepmc: { label: 'Europe PMC', area: 'ciência da vida e saúde', content: 'artigos; texto integral quando de acesso aberto', license: 'acesso aberto (licença por artigo)', readable: 'completo' },
  doaj: { label: 'DOAJ', area: 'ciência', content: 'artigos de periódicos de acesso aberto (resumos)', license: 'acesso aberto', readable: 'resumo' },
  arte_aic: { label: 'Art Institute of Chicago', area: 'arte', content: 'acervo do museu: obras, artistas, técnicas, descrições', license: 'dados CC0; imagens só de obras em domínio público', readable: 'metadados' },
  arte_met: { label: 'The Metropolitan Museum of Art', area: 'arte', content: 'acervo do museu (Open Access)', license: 'CC0 para obras em domínio público', readable: 'metadados' },
  commons: { label: 'Wikimedia Commons', area: 'imagens', content: 'imagens, mapas, diagramas e suas descrições', license: 'livre (licença por arquivo)', readable: 'metadados' },
  nasa_imagens: { label: 'NASA Image and Video Library', area: 'astronomia e espaço', content: 'imagens e descrições oficiais da NASA', license: 'em geral domínio público (NASA)', readable: 'metadados' },
};
type FeedInfo = { label: string; url: string; area: string; license: string };
export const feeds: Record<FeedId, FeedInfo> = {
  nasa_noticias: { label: 'NASA (notícias)', url: 'https://www.nasa.gov/feed/', area: 'espaço', license: 'conteúdo da NASA, em geral domínio público' },
  eso: { label: 'ESO (Observatório Europeu do Sul)', url: 'https://www.eso.org/public/news/feed/', area: 'astronomia', license: 'CC BY 4.0' },
  agencia_brasil: { label: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', area: 'atualidades (Brasil)', license: 'CC BY 4.0' },
  sciencedaily: { label: 'ScienceDaily', url: 'https://www.sciencedaily.com/rss/top/science.xml', area: 'ciência', license: 'manchetes e resumos do feed; texto integral no site' },
  phys: { label: 'Phys.org', url: 'https://phys.org/rss-feed/', area: 'ciência e tecnologia', license: 'manchetes e resumos do feed; texto integral no site' },
};
export const sourceIds = Object.keys(sources) as SourceId[];
export const feedIds = Object.keys(feeds) as FeedId[];

const UA = 'Bunborn/0.2 (artificial-life research; read-only)';
const clip = (t: string, n = 3500) => t.replace(/\s+/g, ' ').trim().slice(0, n);
const entities = (s: string) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** HTML/XML to readable text: scripts, styles and navigation dropped; paragraphs kept. */
export const textOf = (html: string) => entities(html
  .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, '')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|title|sec)>/gi, '\n\n')
  .replace(/<[^>]+>/g, ''))
  .replace(/[ \t  ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const cdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');

async function get(url: URL, accept = 'application/json', max = 400000, headers: Record<string, string> = {}) {
  const call = fetcherRef.current;
  const response = await call(url, { headers: { 'User-Agent': UA, Accept: accept, ...headers }, redirect: 'manual', signal: AbortSignal.timeout(14000) });
  if (response.status >= 300 && response.status < 400) throw new Error('pesquisa_redirecionamento_recusado');
  if (!response.ok) throw new Error('pesquisa_http_' + response.status);
  if (accept === 'application/json') return boundedJson(response, max);
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; total += value.length; if (total > max) { await reader.cancel(); break; } chunks.push(value); }
  return new TextDecoder().decode(chunks.reduce((a, c) => { const out = new Uint8Array(a.length + c.length); out.set(a); out.set(c, a.length); return out; }, new Uint8Array()));
}
// The fetcher is injectable for tests (real calls in homologation, fixtures in unit tests).
const fetcherRef: { current: typeof fetch } = { current: (...a) => fetch(...a) };
function withParams(base: string, params: Record<string, string>) { const u = new URL(base); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); return u; }

// ── Search per source ───────────────────────────────────────────────────────────────────────────
const wikiHost: Partial<Record<SourceId, string>> = { wikipedia: 'pt.wikipedia.org', wikipedia_en: 'en.wikipedia.org', wikcionario: 'pt.wiktionary.org', wikisource: 'pt.wikisource.org' };
async function searchSource(id: SourceId, q: string, now: number): Promise<SourceResult[]> {
  const base = { accessedAt: now, source: id, license: sources[id].license };
  if (id === 'wikipedia' || id === 'wikipedia_en' || id === 'wikcionario') {
    const host = wikiHost[id]!;
    const d = await get(withParams(`https://${host}/w/api.php`, { action: 'query', format: 'json', generator: 'search', gsrsearch: q, gsrlimit: '3', prop: 'extracts|info', ...(id === 'wikcionario' ? {} : { exintro: '1' }), explaintext: '1', exchars: '3500', inprop: 'url' }), 'application/json', 64000) as { query?: { pages?: Record<string, { title: string; extract?: string; pageid: number; index?: number }> } };
    return Object.values(d.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).slice(0, 3).map((p) => ({ ...base, title: p.title, url: `https://${host}/?curid=${p.pageid}`, excerpt: clip(p.extract || 'Sem resumo disponível.'), doc: `${id}:${p.pageid}` }));
  }
  if (id === 'wikisource') {
    const d = await get(withParams('https://pt.wikisource.org/w/api.php', { action: 'query', format: 'json', list: 'search', srsearch: q, srlimit: '4', srnamespace: '0' }), 'application/json', 64000) as { query?: { search?: { title: string; snippet: string; pageid: number }[] } };
    // Chapters of the same work collapse into the work (O Alienista/I → O Alienista).
    const works = [...new Map((d.query?.search ?? []).map((p) => [p.title.split('/')[0], p])).values()].slice(0, 3);
    return works.map((p) => ({ ...base, title: p.title.split('/')[0], url: 'https://pt.wikisource.org/wiki/' + encodeURIComponent(p.title.split('/')[0].replace(/ /g, '_')), excerpt: clip(textOf(p.snippet)) || 'Obra no Wikisource.', doc: 'wikisource:' + p.title.split('/')[0] }));
  }
  if (id === 'wikidata') {
    const d = await get(withParams('https://www.wikidata.org/w/api.php', { action: 'wbsearchentities', format: 'json', search: q, language: 'pt', uselang: 'pt', limit: '3' }), 'application/json', 64000) as { search?: { id: string; label?: string; description?: string }[] };
    return (d.search ?? []).filter((p) => /^Q\d+$/.test(p.id)).slice(0, 3).map((p) => ({ ...base, title: p.label ?? p.id, url: 'https://www.wikidata.org/wiki/' + p.id, excerpt: clip(p.description ?? 'Sem descrição disponível.') }));
  }
  if (id === 'openlibrary') {
    const d = await get(withParams('https://openlibrary.org/search.json', { q, limit: '3', fields: 'key,title,author_name,first_publish_year,subject' }), 'application/json', 200000) as { docs?: { key: string; title: string; author_name?: string[]; first_publish_year?: number; subject?: string[] }[] };
    return (d.docs ?? []).filter((b) => /^\/works\/OL\d+W$/.test(b.key)).slice(0, 3).map((b) => ({ ...base, title: b.title, url: 'https://openlibrary.org' + b.key, author: b.author_name?.slice(0, 3).join(', '), published: b.first_publish_year ? String(b.first_publish_year) : undefined, excerpt: clip([b.author_name?.length ? 'Autoria: ' + b.author_name.slice(0, 3).join(', ') : '', b.first_publish_year ? 'Primeira publicação: ' + b.first_publish_year : '', b.subject?.length ? 'Assuntos: ' + b.subject.slice(0, 8).join(', ') : ''].filter(Boolean).join('. ') || 'Sem detalhes disponíveis.') }));
  }
  if (id === 'gutenberg') {
    const d = await get(withParams('https://gutendex.com/books/', { search: q }), 'application/json', 300000) as { results?: { id: number; title: string; authors?: { name: string }[]; languages?: string[]; subjects?: string[]; copyright?: boolean }[] };
    return (d.results ?? []).filter((b) => b.copyright === false).slice(0, 3).map((b) => ({ ...base, title: b.title, url: `https://www.gutenberg.org/ebooks/${b.id}`, author: b.authors?.map((a) => a.name).slice(0, 2).join('; '), excerpt: clip([b.authors?.length ? 'Autoria: ' + b.authors.map((a) => a.name).slice(0, 2).join('; ') : '', b.languages?.length ? 'Idioma: ' + b.languages.join(', ') : '', b.subjects?.length ? 'Assuntos: ' + b.subjects.slice(0, 5).join('; ') : ''].filter(Boolean).join('. ')), doc: 'gutenberg:' + b.id }));
  }
  if (id === 'arxiv') {
    const body = await get(withParams('https://export.arxiv.org/api/query', { search_query: 'all:' + q, start: '0', max_results: '3' }), 'application/atom+xml', 200000) as string;
    return [...body.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 3).flatMap(([, e]) => {
      const aid = /<id>\s*https?:\/\/arxiv\.org\/abs\/([\w.\/-]+?)\s*<\/id>/.exec(e)?.[1];
      const title = /<title>([\s\S]*?)<\/title>/.exec(e)?.[1];
      if (!aid || !title) return [];
      const authors = [...e.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => m[1].trim()).slice(0, 3).join(', ');
      return [{ ...base, title: clip(textOf(title), 300), url: 'https://arxiv.org/abs/' + aid, author: authors, published: /<published>(\d{4}-\d{2}-\d{2})/.exec(e)?.[1], excerpt: clip(textOf(/<summary>([\s\S]*?)<\/summary>/.exec(e)?.[1] ?? 'Sem resumo disponível.')), doc: 'arxiv:' + aid }];
    });
  }
  if (id === 'crossref') {
    const d = await get(withParams('https://api.crossref.org/works', { query: q, rows: '3', select: 'DOI,title,author,issued,abstract,license,container-title' }), 'application/json', 200000) as { message?: { items?: { DOI: string; title?: string[]; author?: { given?: string; family?: string }[]; issued?: { 'date-parts'?: number[][] }; abstract?: string; 'container-title'?: string[] }[] } };
    return (d.message?.items ?? []).filter((w) => /^10\.\d{4,9}\/\S+$/.test(w.DOI)).slice(0, 3).map((w) => ({ ...base, title: clip(w.title?.[0] ?? w.DOI, 300), url: 'https://doi.org/' + w.DOI, author: w.author?.slice(0, 3).map((a) => [a.given, a.family].filter(Boolean).join(' ')).join(', '), published: w.issued?.['date-parts']?.[0]?.join('-'), excerpt: clip(w.abstract ? textOf(w.abstract) : 'Sem resumo disponível' + (w['container-title']?.[0] ? ` (publicado em ${w['container-title'][0]})` : '') + '.'), doc: w.abstract ? 'crossref:' + w.DOI : undefined }));
  }
  if (id === 'europepmc') {
    const d = await get(withParams('https://www.ebi.ac.uk/europepmc/webservices/rest/search', { query: q, format: 'json', pageSize: '3', resultType: 'core' }), 'application/json', 300000) as { resultList?: { result?: { id: string; source: string; pmcid?: string; title?: string; authorString?: string; pubYear?: string; abstractText?: string; isOpenAccess?: string; license?: string }[] } };
    return (d.resultList?.result ?? []).slice(0, 3).map((r) => ({ ...base, title: clip(textOf(r.title ?? r.id), 300), url: r.pmcid ? `https://europepmc.org/article/PMC/${r.pmcid}` : `https://europepmc.org/article/${r.source}/${r.id}`, author: r.authorString?.slice(0, 160), published: r.pubYear, license: r.license ?? (r.isOpenAccess === 'Y' ? 'acesso aberto' : 'resumo apenas'), excerpt: clip(textOf(r.abstractText ?? 'Sem resumo disponível.')), doc: r.pmcid && r.isOpenAccess === 'Y' && /^PMC\d+$/.test(r.pmcid) ? 'europepmc:' + r.pmcid : undefined }));
  }
  if (id === 'doaj') {
    const d = await get(new URL('https://doaj.org/api/search/articles/' + encodeURIComponent(q) + '?pageSize=3'), 'application/json', 300000) as { results?: { id: string; bibjson?: { title?: string; abstract?: string; author?: { name?: string }[]; year?: string; link?: { url?: string; type?: string }[] } }[] };
    return (d.results ?? []).slice(0, 3).map((r) => ({ ...base, title: clip(r.bibjson?.title ?? r.id, 300), url: 'https://doaj.org/article/' + r.id, author: r.bibjson?.author?.slice(0, 3).map((a) => a.name).join(', '), published: r.bibjson?.year, excerpt: clip(textOf(r.bibjson?.abstract ?? 'Sem resumo disponível.')) }));
  }
  if (id === 'arte_aic') {
    const d = await get(withParams('https://api.artic.edu/api/v1/artworks/search', { q, limit: '3', fields: 'id,title,artist_display,date_display,medium_display,is_public_domain,image_id,style_title,classification_title' }), 'application/json', 200000, { 'AIC-User-Agent': UA }) as { data?: { id: number; title: string; artist_display?: string; date_display?: string; medium_display?: string; is_public_domain?: boolean; style_title?: string; classification_title?: string }[] };
    return (d.data ?? []).slice(0, 3).map((a) => ({ ...base, title: a.title, url: 'https://www.artic.edu/artworks/' + a.id, author: a.artist_display?.split('\n')[0], published: a.date_display, license: a.is_public_domain ? 'domínio público (CC0)' : 'dados CC0; imagem protegida', excerpt: clip([a.artist_display?.replace(/\n/g, ', '), a.date_display, a.medium_display, a.classification_title, a.style_title].filter(Boolean).join('. ')), doc: 'arte_aic:' + a.id }));
  }
  if (id === 'arte_met') {
    const d = await get(withParams('https://collectionapi.metmuseum.org/public/collection/v1.1/search', { q, hasImages: 'true', limit: '3' }), 'application/json', 64000) as { objectIDs?: number[] };
    const ids = (d.objectIDs ?? []).slice(0, 3);
    const objs = await Promise.all(ids.map((oid) => get(new URL('https://collectionapi.metmuseum.org/public/collection/v1/objects/' + oid), 'application/json', 64000).catch(() => null) as Promise<{ objectID: number; title?: string; artistDisplayName?: string; objectDate?: string; medium?: string; culture?: string; department?: string; isPublicDomain?: boolean } | null>));
    return objs.filter((o): o is NonNullable<typeof o> => !!o).map((o) => ({ ...base, title: o.title ?? String(o.objectID), url: 'https://www.metmuseum.org/art/collection/search/' + o.objectID, author: o.artistDisplayName || undefined, published: o.objectDate, license: o.isPublicDomain ? 'domínio público (CC0)' : 'protegida', excerpt: clip([o.artistDisplayName, o.objectDate, o.medium, o.culture, o.department].filter(Boolean).join('. ')), doc: 'arte_met:' + o.objectID }));
  }
  if (id === 'commons') {
    const d = await get(withParams('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: '3', prop: 'imageinfo', iiprop: 'url|extmetadata', iiextmetadatafilter: 'ImageDescription|Artist|LicenseShortName|DateTimeOriginal' }), 'application/json', 200000) as { query?: { pages?: Record<string, { title: string; pageid: number; imageinfo?: { descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }[] }> } };
    return Object.values(d.query?.pages ?? {}).slice(0, 3).map((p) => { const m = p.imageinfo?.[0]?.extmetadata ?? {}; return { ...base, title: p.title.replace(/^File:/, ''), url: 'https://commons.wikimedia.org/?curid=' + p.pageid, author: m.Artist?.value ? clip(textOf(m.Artist.value), 120) : undefined, published: m.DateTimeOriginal?.value ? clip(textOf(m.DateTimeOriginal.value), 40) : undefined, license: m.LicenseShortName?.value ?? 'ver página', excerpt: clip(textOf(m.ImageDescription?.value ?? 'Sem descrição.')) }; });
  }
  // nasa_imagens
  const d = await get(withParams('https://images-api.nasa.gov/search', { q, media_type: 'image', page_size: '3' }), 'application/json', 300000) as { collection?: { items?: { data?: { nasa_id: string; title?: string; description?: string; date_created?: string; center?: string }[] }[] } };
  return (d.collection?.items ?? []).slice(0, 3).flatMap((it) => { const x = it.data?.[0]; if (!x || !/^[\w.-]+$/.test(x.nasa_id)) return []; return [{ ...base, title: x.title ?? x.nasa_id, url: 'https://images.nasa.gov/details/' + x.nasa_id, author: x.center, published: x.date_created?.slice(0, 10), excerpt: clip(textOf(x.description ?? 'Sem descrição.')) }]; });
}

// ── Deterministic router: the question decides the sources, no AI call ─────────────────────────
const fold = (t: string) => t.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
const routes: { stems: string[]; sources: SourceId[] }[] = [
  { stems: ['signific', 'etimolog', 'palavra', 'sinonim', 'definica', 'vocabul'], sources: ['wikcionario', 'wikipedia'] },
  { stems: ['livro', 'romance', 'conto', 'poema', 'poesia', 'poeta', 'literat', 'capitul', 'escritor', 'escritora', 'machado', 'cronica', 'ensaio', 'novela'], sources: ['wikisource', 'openlibrary'] },
  { stems: ['pintur', 'pintor', 'museu', 'escultur', 'gravura', 'impressionis', 'renascen', 'barroc', 'modernis', 'cubis', 'surrealis', 'expressionis', 'aquarel', 'retrato', 'vanguard', 'artista'], sources: ['wikipedia', 'arte_aic'] },
  { stems: ['galaxi', 'planeta', 'estrela', 'nebulos', 'cometa', 'asteroid', 'telescop', 'astronom', 'nasa', 'eclipse', 'universo', 'cosm', 'satelit', 'marte', 'jupiter', 'saturno'], sources: ['wikipedia', 'nasa_imagens'] },
  { stems: ['celula', 'proteina', 'gene', 'genetic', 'doenca', 'saude', 'neuro', 'cerebr', 'medic', 'bacteri', 'virus', 'nutric', 'metabol', 'imun'], sources: ['wikipedia', 'europepmc'] },
  { stems: ['artigo', 'paper', 'periodic', 'revisao'], sources: ['crossref', 'doaj'] },
  { stems: ['fisica', 'quantic', 'matemat', 'algoritm', 'computac', 'teorema', 'equaca', 'relativid', 'termodinam'], sources: ['wikipedia', 'arxiv'] },
  { stems: ['mapa', 'diagrama', 'fotograf', 'ilustra', 'imagem', 'imagens'], sources: ['wikipedia', 'commons'] },
];
/** Up to two sources for a question, from its words; Wikipedia when nothing specific matches. */
export function routeQuery(q: string): SourceId[] {
  const words = fold(q).match(/\p{L}+/gu) ?? [];
  const hit = routes.find((r) => words.some((w) => r.stems.some((s) => w.startsWith(s))));
  return (hit?.sources ?? ['wikipedia', 'wikipedia_en']).slice(0, 2);
}
/** Search one source, or the routed ones (auto). A failing source is reported, not hidden. */
export async function search(source: SourceId | 'auto', q: string, now: number, fetcher: typeof fetch = fetch): Promise<{ results: SourceResult[]; used: SourceId[]; failed: { source: SourceId; error: string }[] }> {
  fetcherRef.current = (u, i) => fetcher(u, i);
  const used = source === 'auto' ? routeQuery(q) : [source];
  const settled = await Promise.allSettled(used.map((id) => searchSource(id, q, now)));
  const results: SourceResult[] = [];
  const failed: { source: SourceId; error: string }[] = [];
  settled.forEach((r, i) => (r.status === 'fulfilled' ? results.push(...r.value) : failed.push({ source: used[i], error: r.reason instanceof Error ? r.reason.message : 'falha' })));
  // Auto: Wikipedia in Portuguese with nothing → English Wikipedia once.
  if (source === 'auto' && !results.length && !used.includes('wikipedia_en')) {
    const extra = await searchSource('wikipedia_en', q, now).catch(() => []);
    if (extra.length) { results.push(...extra); used.push('wikipedia_en'); }
  }
  return { results: results.slice(0, 6), used, failed };
}

// ── Documents: progressive reading in sections ──────────────────────────────────────────────────
export type DocSection = { title: string; text: string };
export type DocMeta = { id: string; source: SourceId; title: string; author?: string; url: string; language?: string; license: string; published?: string; note?: string };
export const docIdPattern = /^(wikipedia|wikipedia_en|wikcionario):\d{1,10}$|^wikisource:[^\u0000-\u001f<>[\]{}|#]{1,200}$|^gutenberg:\d{1,7}$|^arxiv:[\w.\/-]{4,40}$|^crossref:10\.\d{4,9}\/\S{1,200}$|^europepmc:PMC\d{3,10}$|^arte_aic:\d{1,9}$|^arte_met:\d{1,9}$/;
/** A document id from a URL she saw in a search result (only known shapes; anything else is refused). */
export function docFromUrl(url: string): string | null {
  const m = [
    [/^https:\/\/pt\.wikipedia\.org\/\?curid=(\d+)$/, 'wikipedia:'], [/^https:\/\/en\.wikipedia\.org\/\?curid=(\d+)$/, 'wikipedia_en:'], [/^https:\/\/pt\.wiktionary\.org\/\?curid=(\d+)$/, 'wikcionario:'],
    [/^https:\/\/pt\.wikisource\.org\/wiki\/([^?#]+)$/, 'wikisource:'], [/^https:\/\/www\.gutenberg\.org\/ebooks\/(\d+)$/, 'gutenberg:'], [/^https:\/\/arxiv\.org\/abs\/([\w.\/-]+)$/, 'arxiv:'],
    [/^https:\/\/europepmc\.org\/article\/PMC\/(PMC\d+)$/, 'europepmc:'], [/^https:\/\/www\.artic\.edu\/artworks\/(\d+)$/, 'arte_aic:'], [/^https:\/\/www\.metmuseum\.org\/art\/collection\/search\/(\d+)$/, 'arte_met:'],
  ] as const;
  for (const [re, prefix] of m) { const x = re.exec(url.trim()); if (x) { const id = prefix + (prefix === 'wikisource:' ? decodeURIComponent(x[1]).replace(/_/g, ' ') : x[1]); return docIdPattern.test(id) ? id : null; } }
  return null;
}
const SECTION_CHARS = 2600;
/** Long text → sections of readable size, at paragraph boundaries, keeping given headings. */
export function splitSections(parts: DocSection[], maxSections = 160): DocSection[] {
  const out: DocSection[] = [];
  for (const p of parts) {
    const paras = p.text.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
    let buf = '';
    let n = 0;
    const flush = () => { if (buf.trim()) out.push({ title: n++ ? `${p.title} (cont.)` : p.title, text: buf.trim() }); buf = ''; };
    for (const para of paras) {
      if (para.length > SECTION_CHARS) { flush(); for (let i = 0; i < para.length; i += SECTION_CHARS) { buf = para.slice(i, i + SECTION_CHARS); flush(); } continue; }
      if (buf.length + para.length + 2 > SECTION_CHARS) flush();
      buf += (buf ? '\n\n' : '') + para;
    }
    flush();
    if (out.length >= maxSections) return out.slice(0, maxSections);
  }
  return out;
}
const roman = (s: string) => { const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 }; if (!/^[IVXLC]+$/.test(s)) return NaN; let t = 0; for (let i = 0; i < s.length; i++) { const a = v[s[i]], b = v[s[i + 1]] ?? 0; t += a < b ? -a : a; } return t; };
const chapterOrder = (title: string) => { const last = title.split('/').pop()!.trim(); const r = roman(last.toUpperCase()); if (!Number.isNaN(r)) return r; const n = /(\d+)/.exec(last); return n ? Number(n[1]) : 9999; };
/** Fetches and structures a legally readable document. Full text only where the source allows it. */
const wsApi = 'https://pt.wikisource.org/w/api.php';
/** One Wikisource chapter as readable text. */
export async function loadChapter(title: string, fetcher: typeof fetch = fetch): Promise<DocSection[]> {
  fetcherRef.current = (u, i) => fetcher(u, i);
  const d = await get(withParams(wsApi, { action: 'parse', format: 'json', page: title, prop: 'text', formatversion: '2' }), 'application/json', 600000) as { parse?: { text?: string } };
  const html = (d.parse?.text ?? '').replace(/<div class="ws-noexport[\s\S]*?<\/div>\s*<\/div>/, '').replace(/<table[\s\S]*?<\/table>/g, '');
  const text = textOf(html);
  return text ? splitSections([{ title: title.includes('/') ? title.split('/').slice(1).join('/') : title, text }]) : [];
}
export async function openDocument(id: string, fetcher: typeof fetch = fetch): Promise<{ meta: DocMeta; sections: DocSection[]; pending?: string[] }> {
  if (!docIdPattern.test(id)) throw new Error('documento_invalido');
  fetcherRef.current = (u, i) => fetcher(u, i);
  const [src, ...rest] = id.split(':');
  const key = rest.join(':');
  const source = src as SourceId;
  const license = sources[source].license;
  if (source === 'wikipedia' || source === 'wikipedia_en' || source === 'wikcionario') {
    const host = wikiHost[source]!;
    const d = await get(withParams(`https://${host}/w/api.php`, { action: 'query', format: 'json', prop: 'extracts|info', explaintext: '1', exsectionformat: 'wiki', inprop: 'url', pageids: key, formatversion: '2' }), 'application/json', 900000) as { query?: { pages?: { title: string; extract?: string; missing?: boolean }[] } };
    const p = d.query?.pages?.[0];
    if (!p || p.missing || !p.extract) throw new Error('documento_inexistente');
    const parts: DocSection[] = [];
    let current: DocSection = { title: 'Introdução', text: '' };
    for (const line of p.extract.split('\n')) {
      const h = /^(={2,4})\s*(.+?)\s*\1$/.exec(line.trim());
      if (h) { if (current.text.trim()) parts.push(current); current = { title: h[2], text: '' }; } else current.text += line + '\n';
    }
    if (current.text.trim()) parts.push(current);
    const skip = /^(referências|ligações externas|bibliografia|ver também|notas|references|external links|see also|notes|further reading)$/i;
    return { meta: { id, source, title: p.title, url: `https://${host}/?curid=${key}`, language: source === 'wikipedia_en' ? 'en' : 'pt', license }, sections: splitSections(parts.filter((x) => !skip.test(x.title))) };
  }
  if (source === 'wikisource') {
    const pages = await get(withParams(wsApi, { action: 'query', format: 'json', list: 'allpages', apprefix: key + '/', apnamespace: '0', aplimit: '120', formatversion: '2' }), 'application/json', 200000) as { query?: { allpages?: { title: string }[] } };
    const chapters = (pages.query?.allpages ?? []).map((x) => x.title).filter((t) => t.split('/').length === 2).sort((a, b) => chapterOrder(a) - chapterOrder(b) || a.localeCompare(b));
    const titles = chapters.length ? chapters : [key];
    const sections = await loadChapter(titles[0], fetcher);
    if (!sections.length) throw new Error('documento_inexistente');
    return { meta: { id, source, title: key, url: 'https://pt.wikisource.org/wiki/' + encodeURIComponent(key.replace(/ /g, '_')), language: 'pt', license, note: titles.length > 1 ? `${titles.length} capítulos; cada um é trazido quando a leitura chega nele` : undefined }, sections, pending: titles.slice(1) };
  }
  if (source === 'gutenberg') {
    const meta = await get(new URL('https://gutendex.com/books/' + key), 'application/json', 64000) as { title?: string; authors?: { name: string }[]; languages?: string[]; copyright?: boolean };
    if (meta.copyright !== false) throw new Error('documento_protegido');
    const raw = await get(new URL(`https://www.gutenberg.org/cache/epub/${key}/pg${key}.txt`), 'text/plain', 1500000) as string;
    const body = raw.split(/\*\*\* ?START OF (?:THE|THIS) PROJECT GUTENBERG[^\n]*\n/i)[1]?.split(/\*\*\* ?END OF (?:THE|THIS) PROJECT GUTENBERG/i)[0] ?? raw;
    const chapters = body.split(/\n(?=(?:CHAPTER|Chapter|CAPÍTULO|Capítulo|STAVE|Stave|BOOK|PART)\s+[\w.]+)/).map((c, i) => ({ title: c.trim().split('\n')[0].slice(0, 80) || `Parte ${i + 1}`, text: c.replace(/\r/g, '') }));
    return { meta: { id, source, title: meta.title ?? key, author: meta.authors?.map((a) => a.name).join('; '), url: 'https://www.gutenberg.org/ebooks/' + key, language: meta.languages?.[0], license }, sections: splitSections(chapters) };
  }
  if (source === 'arxiv') {
    const body = await get(withParams('https://export.arxiv.org/api/query', { id_list: key }), 'application/atom+xml', 200000) as string;
    const e = /<entry>([\s\S]*?)<\/entry>/.exec(body)?.[1];
    if (!e) throw new Error('documento_inexistente');
    return { meta: { id, source, title: clip(textOf(/<title>([\s\S]*?)<\/title>/.exec(e)?.[1] ?? key), 300), author: [...e.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => m[1].trim()).slice(0, 6).join(', '), url: 'https://arxiv.org/abs/' + key, published: /<published>(\d{4}-\d{2}-\d{2})/.exec(e)?.[1], language: 'en', license, note: 'só o resumo: o texto integral é PDF e não é lido aqui' }, sections: [{ title: 'Resumo', text: textOf(/<summary>([\s\S]*?)<\/summary>/.exec(e)?.[1] ?? '') }] };
  }
  if (source === 'crossref') {
    const d = await get(new URL('https://api.crossref.org/works/' + encodeURIComponent(key)), 'application/json', 300000) as { message?: { title?: string[]; abstract?: string; author?: { given?: string; family?: string }[]; issued?: { 'date-parts'?: number[][] } } };
    const m = d.message;
    if (!m?.abstract) throw new Error('documento_sem_resumo');
    return { meta: { id, source, title: clip(m.title?.[0] ?? key, 300), author: m.author?.slice(0, 6).map((a) => [a.given, a.family].filter(Boolean).join(' ')).join(', '), url: 'https://doi.org/' + key, published: m.issued?.['date-parts']?.[0]?.join('-'), license, note: 'só o resumo registrado no Crossref' }, sections: [{ title: 'Resumo', text: textOf(m.abstract) }] };
  }
  if (source === 'europepmc') {
    const xml = await get(new URL(`https://www.ebi.ac.uk/europepmc/webservices/rest/${key}/fullTextXML`), 'application/xml', 1500000) as string;
    const title = textOf(/<article-title>([\s\S]*?)<\/article-title>/.exec(xml)?.[1] ?? key);
    const licence = textOf(/<license[^>]*>([\s\S]*?)<\/license>/.exec(xml)?.[1] ?? '').slice(0, 200) || license;
    const abstract = textOf(/<abstract[^>]*>([\s\S]*?)<\/abstract>/.exec(xml)?.[1] ?? '');
    const body = /<body>([\s\S]*?)<\/body>/.exec(xml)?.[1] ?? '';
    const secs = [...body.matchAll(/<sec[^>]*>\s*<title>([\s\S]*?)<\/title>([\s\S]*?)(?=<sec[^>]*>\s*<title>|<\/body>|$)/g)].map((m) => ({ title: textOf(m[1]), text: textOf(m[2].replace(/<(xref|table-wrap|fig)[\s\S]*?<\/\1>/g, '')) })).filter((x) => x.text);
    return { meta: { id, source, title, url: `https://europepmc.org/article/PMC/${key}`, language: 'en', license: licence }, sections: splitSections([...(abstract ? [{ title: 'Resumo', text: abstract }] : []), ...secs]) };
  }
  if (source === 'arte_aic') {
    const d = await get(withParams('https://api.artic.edu/api/v1/artworks/' + key, { fields: 'id,title,artist_display,date_display,medium_display,dimensions,description,short_description,is_public_domain,place_of_origin,style_title,classification_title,credit_line,inscriptions' }), 'application/json', 200000, { 'AIC-User-Agent': UA }) as { data?: Record<string, string | boolean | null> };
    const a = d.data;
    if (!a) throw new Error('documento_inexistente');
    const facts = [['Artista', a.artist_display], ['Data', a.date_display], ['Técnica', a.medium_display], ['Dimensões', a.dimensions], ['Origem', a.place_of_origin], ['Estilo', a.style_title], ['Classificação', a.classification_title], ['Crédito', a.credit_line]].filter(([, v]) => v).map(([k, v]) => `${k}: ${String(v).replace(/\n/g, ', ')}`).join('\n');
    return { meta: { id, source, title: String(a.title), author: String(a.artist_display ?? '').split('\n')[0], url: 'https://www.artic.edu/artworks/' + key, license: a.is_public_domain ? 'domínio público (CC0)' : 'dados CC0; imagem protegida', note: 'ficha e descrição do museu; a imagem não é vista por você, só o que o museu escreveu sobre ela' }, sections: [{ title: 'Ficha', text: facts }, ...(a.description ? [{ title: 'Descrição do museu', text: textOf(String(a.description)) }] : [])] };
  }
  if (source === 'arte_met') {
    const o = await get(new URL('https://collectionapi.metmuseum.org/public/collection/v1/objects/' + key), 'application/json', 64000) as Record<string, string | boolean | number | null>;
    const facts = [['Artista', o.artistDisplayName], ['Nacionalidade', o.artistNationality], ['Data', o.objectDate], ['Técnica', o.medium], ['Dimensões', o.dimensions], ['Cultura', o.culture], ['Período', o.period], ['Departamento', o.department], ['Crédito', o.creditLine]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
    return { meta: { id, source, title: String(o.title ?? key), author: String(o.artistDisplayName ?? '') || undefined, url: 'https://www.metmuseum.org/art/collection/search/' + key, license: o.isPublicDomain ? 'domínio público (CC0)' : 'protegida', note: 'ficha do museu; a imagem não é vista por você' }, sections: [{ title: 'Ficha', text: facts || 'Sem dados.' }] };
  }
  throw new Error('documento_invalido');
}

// ── News feeds (optional, chosen by her) ────────────────────────────────────────────────────────
export type FeedItem = { title: string; url: string; published: string | null; summary: string; feed: FeedId; matched?: boolean };
/** Latest items of a feed; with a topic, the matching ones first, or the latest marked as not matching. */
export async function readFeed(id: FeedId, topic: string | null, fetcher: typeof fetch = fetch): Promise<FeedItem[]> {
  fetcherRef.current = (u, i) => fetcher(u, i);
  const xml = await get(new URL(feeds[id].url), 'application/rss+xml, application/xml, text/xml', 400000) as string;
  const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const tag = (n: string) => cdata(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)<\\/${n}>`).exec(it)?.[1] ?? '');
    const link = textOf(tag('link'));
    const date = textOf(tag('pubDate') || tag('dc:date'));
    const parsed = date ? new Date(date) : null;
    return { title: clip(textOf(tag('title')), 200), url: /^https:\/\/[\w.-]+\//.test(link) ? link : feeds[id].url, published: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null, summary: clip(textOf(tag('description')), 360), feed: id };
  }).filter((x) => x.title);
  if (!topic) return items.slice(0, 6);
  const words = fold(topic).match(/\p{L}{4,}/gu) ?? [];
  const scored = items.map((x) => ({ x, n: words.filter((w) => fold(x.title + ' ' + x.summary).includes(w)).length })).filter((s) => s.n > 0).sort((a, b) => b.n - a.n);
  if (!scored.length) return items.slice(0, 6).map((x) => ({ ...x, matched: false }));
  return scored.slice(0, 6).map((s) => ({ ...s.x, matched: true }));
}
/** Which feed fits a topic, when she does not name one. */
export function routeFeed(topic: string | null): FeedId {
  const t = fold(topic ?? '');
  if (/astronom|estrela|galaxia|telescopio|universo|planeta/.test(t)) return 'eso';
  if (/espaco|nasa|foguete|lua|marte|missao/.test(t)) return 'nasa_noticias';
  if (/tecnolog|fisica|quimica|materia/.test(t)) return 'phys';
  if (/brasil|cultura|politica|cidade|educacao|esporte/.test(t)) return 'agencia_brasil';
  return 'sciencedaily';
}
