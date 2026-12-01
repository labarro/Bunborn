// Development-only harness (world-preview.html, not built): the World tab with an explicitly
// SYNTHETIC state and records, to review the art and layout. Nothing here belongs to Lumi.
// ?r=floresta|lago|campos|oficina|biblioteca|observatorio|museu (where the synthetic rabbit is),
// &s=mapa|lugar|biblioteca|oficina|descobertas|pessoal, &h=hour (virtual hour of day), &season=0..3.
import { createRoot } from 'react-dom/client';
import WorldPanel from './WorldPanel';
import { born, type State } from '../../shared/domain';
import { initialWorld, regions, type RegionId } from '../../shared/regions';
import '../style.css';

const q = new URLSearchParams(location.search);
const region = (q.get('r') ?? 'floresta') as RegionId;
const hour = Number(q.get('h') ?? 10);
const season = Number(q.get('season') ?? 0);
const s: State = born(Date.now());
s.virtualMinutes = season * 14 * 1440 + 3 * 1440 + hour * 60;
s.updatedAt = Date.now();
s.paused = true;
s.identity.name = 'SINTÉTICA';
s.world = { ...initialWorld(), region, visited: { casa: 0, floresta: 10, oficina: 20, [region]: 30 }, known: ['casa', 'floresta', 'campos', 'oficina', 'lago', 'biblioteca', 'museu', 'observatorio'], materials: { galho: 4, madeira: 2, junco: 3, argila: 1, flor_amarela: 5, lamparina: 1 }, structures: [{ id: 'mirante_sint', tipo: 'mirante', nome: 'Mirante (SINTÉTICO)', regiao: 'campos', stage: 3, status: 'pronta', startedAt: 0 }, { id: 'estufa_sint', tipo: 'estufa', nome: 'Estufa (SINTÉTICA)', regiao: 'campos', stage: 2, status: 'em_construcao', startedAt: 0 }, { id: 'abrigo_sint', tipo: 'abrigo', nome: 'Abrigo (SINTÉTICO)', regiao: 'campos', stage: 0, status: 'aguardando_aprovacao', startedAt: 0 }] };
s.activity = { kind: 'explorar', until: s.virtualMinutes + 20, target: `${region}:${regions[region].features[1]?.id ?? regions[region].features[0].id}`, intention: 'prévia sintética' };
const now = Date.now();
const rec = (kind: string, content: string, data: Record<string, unknown>, i: number) => ({ id: kind + i, entityId: kind + ':' + i, content, data, realAt: now - i * 3600000, virtualAt: 0 });
const irrigation = { nome: 'Regador de juncos (SINTÉTICO)', finalidade: 'levar água ao canteiro 1', componentes: [{ id: 'base', tipo: 'base', material: 'madeira', tamanho: 2 }, { id: 'pote', tipo: 'reservatorio', material: 'argila', tamanho: 1 }, { id: 'cano', tipo: 'tubo', material: 'junco', tamanho: 2 }, { id: 'bico', tipo: 'saida', material: 'junco', tamanho: 1, alvo: 'canteiro_1' }], conexoes: [{ de: 'base', para: 'pote', tipo: 'fixa' }, { de: 'pote', para: 'cano', tipo: 'tubo' }, { de: 'cano', para: 'bico', tipo: 'tubo' }] };
const lyre = { nome: 'Lira de arame (SINTÉTICA)', finalidade: 'tocar', componentes: [{ id: 'base', tipo: 'base', material: 'madeira', tamanho: 2 }, { id: 'caixa', tipo: 'caixa_ressonancia', material: 'madeira', tamanho: 2 }, { id: 'c1', tipo: 'corda', material: 'arame', tamanho: 1 }, { id: 'c2', tipo: 'corda', material: 'arame', tamanho: 3 }], conexoes: [{ de: 'base', para: 'caixa', tipo: 'fixa' }, { de: 'caixa', para: 'c1', tipo: 'tensionada' }, { de: 'caixa', para: 'c2', tipo: 'tensionada' }] };
const lamp = { nome: 'Luminária de musgo (SINTÉTICA)', finalidade: 'iluminar o canteiro à sombra', componentes: [{ id: 'base', tipo: 'base', material: 'pedra', tamanho: 2 }, { id: 'luz', tipo: 'luz', material: 'lamparina', tamanho: 1 }, { id: 'cupula', tipo: 'lente', material: 'vidro', tamanho: 1 }], conexoes: [{ de: 'base', para: 'luz', tipo: 'fixa' }, { de: 'luz', para: 'cupula', tipo: 'fixa' }] };
const fixture = {
  livro: [rec('livro', 'O Alienista', { documento: 'wikisource:O Alienista', titulo: 'O Alienista', autoria: 'Machado de Assis', fonte: 'wikisource', licenca: 'domínio público', url: 'https://pt.wikisource.org/wiki/O_Alienista', status: 'lendo', read: [0, 1, 2], total: 13 }, 1), rec('livro', 'Óptica', { documento: 'wikipedia:29001', titulo: 'Óptica', fonte: 'wikipedia', licenca: 'CC BY-SA 4.0', url: 'https://pt.wikipedia.org/?curid=29001', status: 'concluido', read: [0, 1, 2, 3], total: 4 }, 2)],
  anotacao: [rec('anotacao', 'SINTÉTICO: a razão do alienista vira uma forma de loucura.', { documento: 'wikisource:O Alienista', tipo: 'interpretacao' }, 1)],
  pergunta: [rec('pergunta', 'SINTÉTICO: por que a luz muda de direção na água?', { status: 'aberta' }, 1)],
  invencao: [rec('invencao', irrigation.nome, { spec: irrigation, status: 'construida', built: 4, versao: 1 }, 1), rec('invencao', lyre.nome, { spec: lyre, status: 'em_construcao', built: 2, versao: 2 }, 2), rec('invencao', lamp.nome, { spec: lamp, status: 'projeto', built: 0, versao: 1 }, 3)],
  teste_invencao: [], descoberta: [rec('descoberta', 'Encontrou um musgo que emite uma luz fraca (SINTÉTICO).', { id: 'musgo_brilha', regiao: 'floresta', primeira: true, detalhe: 'Na base do carvalho.' }, 1)],
  receita: [rec('receita', 'Cozinhou Salada do jardim (SINTÉTICO): fresco, ácido; textura crocante (agradável).', {}, 1)], aspiracao: [], significado: [], vitrine: [], sonho: [rec('sonho', 'Sonho (imaginado; não aconteceu): SINTÉTICO.', {}, 1)], recomendacao: [], viagem: [rec('viagem', 'Chegou à Floresta pela primeira vez (SINTÉTICO).', {}, 1)], coleta: [], exploracao: [], uso_invencao: [],
};
const real = window.fetch.bind(window);
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => (String(input).includes('/api/beyond') ? Response.json(fixture) : real(input, init))) as typeof fetch;
function Harness() { return <div style={{ maxWidth: 1180, margin: '0 auto', padding: 16 }}><WorldPanel state={s} auth={q.get('auth') === '1'} /></div>; }
createRoot(document.getElementById('root')!).render(<Harness />);
// Choose the initial section through the URL (clicks the tab once mounted).
const sec = q.get('s');
if (sec) setTimeout(() => { const b = [...document.querySelectorAll('.world-tabs button')].find((x) => x.textContent?.trim().toLowerCase() === sec); (b as HTMLButtonElement | undefined)?.click(); }, 200);
