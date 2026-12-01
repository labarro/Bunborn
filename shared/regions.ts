// The world beyond the house (01/12, "A World Beyond"). Regions are modular and computed on demand:
// what grows, what can be found and what is there is a pure function of the virtual clock plus the
// small trace she leaves (what she collected, discovered, built). Nothing is simulated in the
// background and no AI call updates the world. The house stays her home, untouched.
import { DAY, isRaining, periodOf, seasonOf, weatherAt, skyAt, type Season, type Period, type Condition } from './world.ts';

export type RegionId = 'casa' | 'floresta' | 'lago' | 'campos' | 'oficina' | 'biblioteca' | 'observatorio' | 'museu';
export type Feature = { id: string; label: string; x: number; y: number; kind: string; offers: string[]; note?: string };
export type Resource = { id: string; material: string; label: string; at: string; stock: number; regrowHours: number; seasons?: Season[]; needs?: 'chuva_recente' | 'noite' | 'dia' };
type When = { seasons?: Season[]; periods?: Period[]; weather?: Condition[]; afterRain?: boolean; clearNight?: boolean; rare?: number };
export type Discoverable = { id: string; label: string; detail: string; at: string; when: When; yields?: Record<string, number>; once?: boolean; reveals?: RegionId; doc?: string };
export type Region = {
  id: RegionId; label: string; kind: 'lar' | 'natureza' | 'construcao'; description: string; ambience: string;
  size: { w: number; h: number }; palette: { ground: string; accent: string };
  features: Feature[]; resources: Resource[]; discoverables: Discoverable[];
  /** Places she knows exist from the start (seen from home or signposted). */ known?: boolean;
  /** Can eat/drink/rest here, and how (body needs stay possible away from home). */ care: { beber?: string; comer?: string; descansar?: string; higiene?: string };
};
export type Edge = { a: RegionId; b: RegionId; minutes: number; path: string };

export const regions: Record<RegionId, Region> = {
  casa: { id: 'casa', label: 'Casa', kind: 'lar', description: 'O lar dela: quarto, estúdio, banheiro, sala, cozinha e jardim.', ambience: 'casa', size: { w: 20, h: 16 }, palette: { ground: '#9cc27a', accent: '#c8a27c' }, features: [{ id: 'despensa', label: 'Despensa', x: 1, y: 1, kind: 'despensa', offers: ['coletar'] }, { id: 'bau', label: 'Baú', x: 1, y: 7, kind: 'bau', offers: ['coletar'] }],
    resources: [{ id: 'farinha', material: 'farinha', label: 'farinha', at: 'despensa', stock: 6, regrowHours: 24 }, { id: 'sal', material: 'sal', label: 'sal', at: 'despensa', stock: 6, regrowHours: 48 }, { id: 'retalhos', material: 'tecido', label: 'retalhos de tecido', at: 'bau', stock: 4, regrowHours: 48 }],
    discoverables: [], known: true, care: { beber: 'cozinha', comer: 'cozinha', descansar: 'sofá', higiene: 'banheiro' } },
  floresta: {
    id: 'floresta', label: 'Floresta', kind: 'natureza', known: true,
    description: 'Uma mata de árvores altas, com trilhas, uma clareira, um riacho e um carvalho muito antigo.', ambience: 'floresta',
    size: { w: 18, h: 14 }, palette: { ground: '#5f8f4e', accent: '#3f6b3a' },
    features: [
      { id: 'trilha', label: 'Trilha de terra', x: 2, y: 7, kind: 'trilha', offers: ['explorar'] },
      { id: 'clareira', label: 'Clareira', x: 9, y: 6, kind: 'clareira', offers: ['observar', 'descansar', 'explorar'] },
      { id: 'carvalho', label: 'Carvalho antigo', x: 13, y: 4, kind: 'arvore_grande', offers: ['observar', 'descansar', 'explorar'] },
      { id: 'riacho', label: 'Riacho', x: 6, y: 11, kind: 'riacho', offers: ['observar', 'beber', 'explorar'] },
      { id: 'tronco', label: 'Tronco caído', x: 15, y: 10, kind: 'tronco', offers: ['descansar', 'explorar'] },
    ],
    resources: [
      { id: 'galhos', material: 'galho', label: 'galhos caídos', at: 'trilha', stock: 6, regrowHours: 18 },
      { id: 'cipos', material: 'cipo', label: 'cipós', at: 'carvalho', stock: 4, regrowHours: 30 },
      { id: 'folhas', material: 'folha', label: 'folhas', at: 'clareira', stock: 10, regrowHours: 8 },
      { id: 'resina', material: 'resina', label: 'resina de tronco', at: 'tronco', stock: 2, regrowHours: 48 },
      { id: 'flores_vermelhas', material: 'flor_vermelha', label: 'flores vermelhas', at: 'trilha', stock: 6, regrowHours: 24, seasons: ['primavera', 'verao'] },
      { id: 'cogumelos', material: 'cogumelo', label: 'cogumelos', at: 'tronco', stock: 4, regrowHours: 20, needs: 'chuva_recente' },
      { id: 'amoras', material: 'amora', label: 'amoras silvestres', at: 'trilha', stock: 8, regrowHours: 16, seasons: ['verao', 'outono'] },
      { id: 'hortela', material: 'hortela', label: 'hortelã', at: 'riacho', stock: 5, regrowHours: 20 },
      { id: 'musgo', material: 'musgo_luminoso', label: 'musgo que brilha', at: 'carvalho', stock: 2, regrowHours: 72, needs: 'noite' },
    ],
    discoverables: [
      { id: 'musgo_brilha', label: 'um musgo que emite uma luz fraca e esverdeada no escuro', detail: 'Na base do carvalho, só visível com pouca luz.', at: 'carvalho', when: { periods: ['noite', 'madrugada'], afterRain: true } },
      { id: 'ninho', label: 'um ninho vazio, trançado com fios finos e penugem', detail: 'Encaixado num galho baixo do carvalho.', at: 'carvalho', when: { seasons: ['primavera', 'verao'] } },
      { id: 'pegadas', label: 'pegadas pequenas e alinhadas na lama da margem', detail: 'Alguma coisa passou por aqui há pouco.', at: 'riacho', when: { afterRain: true } },
      { id: 'samambaia', label: 'uma samambaia de folhas enroladas como espirais', detail: 'Cresce na sombra úmida, perto do tronco caído.', at: 'tronco', when: { seasons: ['primavera', 'outono'] } },
      { id: 'caixa_antiga', label: 'uma caixinha de metal enferrujada, presa entre raízes', detail: 'Dentro: um carretel de arame e um caco de vidro.', at: 'carvalho', when: { rare: 0.18 }, yields: { arame: 2, vidro: 1 }, once: true },
      { id: 'caminho_lago', label: 'um caminho de pedras que desce até um lago', detail: 'Seguindo o riacho, a mata se abre para a água.', at: 'riacho', when: {}, reveals: 'lago', once: true },
      { id: 'cogumelos_anel', label: 'cogumelos crescendo num círculo quase perfeito', detail: 'Na clareira, depois da chuva.', at: 'clareira', when: { afterRain: true, rare: 0.5 } },
    ],
    care: { beber: 'riacho', comer: 'amoras e cogumelos, quando há', descansar: 'clareira' },
  },
  lago: {
    id: 'lago', label: 'Lago', kind: 'natureza',
    description: 'Um lago calmo, com margem de argila, juncos, pedras lisas e um píer de madeira.', ambience: 'lago',
    size: { w: 18, h: 14 }, palette: { ground: '#86b06a', accent: '#4f8fb3' },
    features: [
      { id: 'margem', label: 'Margem de argila', x: 4, y: 9, kind: 'margem', offers: ['explorar', 'observar'] },
      { id: 'juncos', label: 'Juncos', x: 2, y: 5, kind: 'juncos', offers: ['explorar'] },
      { id: 'pier', label: 'Píer', x: 11, y: 7, kind: 'pier', offers: ['observar', 'descansar', 'explorar'] },
      { id: 'pedras', label: 'Pedras lisas', x: 14, y: 11, kind: 'pedras', offers: ['descansar', 'explorar'] },
      { id: 'agua', label: 'Água do lago', x: 9, y: 4, kind: 'agua', offers: ['observar', 'beber', 'higiene'] },
    ],
    resources: [
      { id: 'argila', material: 'argila', label: 'argila', at: 'margem', stock: 6, regrowHours: 12 },
      { id: 'juncos', material: 'junco', label: 'juncos', at: 'juncos', stock: 8, regrowHours: 20 },
      { id: 'pedras_lisas', material: 'pedra_lisa', label: 'pedras lisas', at: 'pedras', stock: 5, regrowHours: 40 },
      { id: 'conchas', material: 'concha', label: 'conchas', at: 'margem', stock: 3, regrowHours: 48 },
      { id: 'flores_azuis', material: 'flor_azul', label: 'flores azuis', at: 'pier', stock: 5, regrowHours: 24, seasons: ['primavera', 'verao', 'outono'] },
    ],
    discoverables: [
      { id: 'libelulas', label: 'insetos de asas transparentes pairando parados sobre a água', detail: 'Movem-se em saltos rápidos, e as asas brilham.', at: 'pier', when: { seasons: ['verao', 'primavera'], periods: ['manha', 'tarde'], weather: ['limpo', 'nublado'] } },
      { id: 'reflexo_lua', label: 'a lua inteira repetida na água, tremendo quando venta', detail: 'Do píer, a lua aparece duas vezes.', at: 'pier', when: { clearNight: true } },
      { id: 'nevoa_agua', label: 'uma névoa baixa que flutua sobre a superfície do lago', detail: 'Some aos poucos quando o sol sobe.', at: 'agua', when: { periods: ['amanhecer'], seasons: ['outono', 'inverno', 'primavera'] } },
      { id: 'fossil', label: 'uma pedra com a marca de uma concha em espiral gravada dentro', detail: 'Parece uma concha, mas é pedra.', at: 'pedras', when: { rare: 0.15 }, yields: { pedra_lisa: 1 }, once: true },
      { id: 'peixes', label: 'peixes pequenos que se espalham quando uma sombra passa', detail: 'Perto das pedras, na água rasa.', at: 'pedras', when: { periods: ['manha', 'tarde', 'entardecer'] } },
      { id: 'gelo_borda', label: 'uma película fina de gelo na borda da água', detail: 'Estala quando tocada.', at: 'margem', when: { seasons: ['inverno'], periods: ['madrugada', 'amanhecer'] } },
    ],
    care: { beber: 'água do lago', higiene: 'água do lago', descansar: 'píer' },
  },
  campos: {
    id: 'campos', label: 'Campos e colinas', kind: 'natureza', known: true,
    description: 'Campos abertos de capim e flores, uma colina alta com um moinho velho e um céu largo.', ambience: 'campos',
    size: { w: 20, h: 14 }, palette: { ground: '#a8c46a', accent: '#d8c06a' },
    features: [
      { id: 'campo', label: 'Campo florido', x: 5, y: 8, kind: 'campo', offers: ['explorar', 'observar', 'descansar'] },
      { id: 'colina', label: 'Colina alta', x: 14, y: 4, kind: 'colina', offers: ['observar', 'explorar'] },
      { id: 'moinho', label: 'Moinho velho', x: 10, y: 3, kind: 'moinho', offers: ['explorar', 'observar'] },
      { id: 'pedreira', label: 'Afloramento de pedras', x: 17, y: 10, kind: 'pedras', offers: ['explorar'] },
      { id: 'colmeias', label: 'Flores com abelhas', x: 3, y: 4, kind: 'colmeia', offers: ['observar', 'explorar'] },
    ],
    resources: [
      { id: 'flores_amarelas', material: 'flor_amarela', label: 'flores amarelas', at: 'campo', stock: 8, regrowHours: 20, seasons: ['primavera', 'verao'] },
      { id: 'flores_azuis', material: 'flor_azul', label: 'flores azuis', at: 'colina', stock: 4, regrowHours: 30, seasons: ['primavera', 'verao', 'outono'] },
      { id: 'pedras', material: 'pedra', label: 'pedras', at: 'pedreira', stock: 6, regrowHours: 60 },
      { id: 'sementes', material: 'semente', label: 'sementes de capim', at: 'campo', stock: 6, regrowHours: 24, seasons: ['verao', 'outono'] },
      { id: 'mel', material: 'mel', label: 'mel', at: 'colmeias', stock: 2, regrowHours: 72, seasons: ['primavera', 'verao'] },
    ],
    discoverables: [
      { id: 'arco_iris_campo', label: 'um arco de cores que atravessa o céu inteiro sobre o campo', detail: 'Aparece com sol baixo e o ar ainda molhado.', at: 'colina', when: { afterRain: true, periods: ['manha', 'tarde', 'entardecer'], weather: ['limpo', 'nublado'] } },
      { id: 'vento_capim', label: 'ondas que correm pelo capim como se fosse água', detail: 'O vento desenha o caminho dele no campo.', at: 'campo', when: { weather: ['limpo', 'nublado'] } },
      { id: 'borboletas', label: 'borboletas laranja que pousam e abrem as asas devagar', detail: 'Sempre nas flores amarelas.', at: 'campo', when: { seasons: ['primavera', 'verao'], periods: ['manha', 'tarde'] } },
      { id: 'engrenagem_moinho', label: 'uma engrenagem de madeira solta no chão do moinho', detail: 'Dentes gastos, mas inteira.', at: 'moinho', when: {}, yields: { madeira: 2 }, once: true },
      { id: 'cupula', label: 'uma cúpula branca no alto da colina mais distante', detail: 'Do topo da colina dá para ver uma construção redonda.', at: 'colina', when: {}, reveals: 'observatorio', once: true },
      { id: 'vila', label: 'telhados de uma vila ao longe, com uma torre de relógio', detail: 'Uma estrada desce do campo até lá.', at: 'colina', when: { weather: ['limpo', 'nublado'] }, reveals: 'biblioteca', once: true },
      { id: 'geada', label: 'o capim todo branco e crocante sob os pés', detail: 'Derrete quando o sol bate.', at: 'campo', when: { seasons: ['inverno'], periods: ['madrugada', 'amanhecer'] } },
    ],
    care: { comer: 'mel e sementes, quando há', descansar: 'campo florido' },
  },
  oficina: {
    id: 'oficina', label: 'Oficina', kind: 'construcao', known: true,
    description: 'Um galpão perto de casa, com bancada, ferramentas, prateleiras de materiais e uma área de testes.', ambience: 'oficina',
    size: { w: 10, h: 8 }, palette: { ground: '#b99a74', accent: '#7a5a3c' },
    features: [
      { id: 'bancada', label: 'Bancada', x: 4, y: 3, kind: 'bancada', offers: ['inventar', 'preparar'] },
      { id: 'ferramentas', label: 'Painel de ferramentas', x: 2, y: 0, kind: 'ferramentas', offers: ['observar'] },
      { id: 'estoque', label: 'Prateleiras de materiais', x: 7, y: 0, kind: 'estoque', offers: ['coletar'] },
      { id: 'testes', label: 'Área de testes', x: 7, y: 5, kind: 'testes', offers: ['inventar'] },
      { id: 'banco', label: 'Banco', x: 1, y: 6, kind: 'banco', offers: ['descansar'] },
    ],
    resources: [
      { id: 'tabuas', material: 'madeira', label: 'tábuas', at: 'estoque', stock: 6, regrowHours: 24 },
      { id: 'chapas', material: 'metal', label: 'chapas de metal', at: 'estoque', stock: 4, regrowHours: 36 },
      { id: 'arame', material: 'arame', label: 'arame', at: 'estoque', stock: 6, regrowHours: 24 },
      { id: 'vidro', material: 'vidro', label: 'vidro', at: 'estoque', stock: 3, regrowHours: 36 },
      { id: 'lamparinas', material: 'lamparina', label: 'lamparinas', at: 'estoque', stock: 2, regrowHours: 72 },
      { id: 'papel', material: 'papel', label: 'papel', at: 'estoque', stock: 10, regrowHours: 24 },
    ],
    discoverables: [
      { id: 'caderno_projetos', label: 'um caderno de esboços em branco preso por um elástico', detail: 'Ficou na gaveta da bancada.', at: 'bancada', when: {}, yields: { papel: 4 }, once: true },
      { id: 'polia', label: 'uma roldana que gira sem ruído', detail: 'Pendurada no teto, com uma corda.', at: 'ferramentas', when: {} },
    ],
    care: { descansar: 'banco' },
  },
  biblioteca: {
    id: 'biblioteca', label: 'Biblioteca da vila', kind: 'construcao',
    description: 'Uma biblioteca pública na vila, com estantes altas, mesas de estudo e janelas grandes.', ambience: 'biblioteca',
    size: { w: 12, h: 9 }, palette: { ground: '#a3826a', accent: '#6b4a3a' },
    features: [
      { id: 'literatura', label: 'Estante de literatura em português', x: 2, y: 0, kind: 'estante_alta', offers: ['explorar', 'ler'] },
      { id: 'arte', label: 'Estante de arte', x: 6, y: 0, kind: 'estante_alta', offers: ['explorar', 'ler'] },
      { id: 'ciencia', label: 'Estante de ciência', x: 10, y: 0, kind: 'estante_alta', offers: ['explorar', 'ler'] },
      { id: 'mesa_estudo', label: 'Mesa de estudo', x: 6, y: 5, kind: 'mesa_estudo', offers: ['ler', 'pesquisar', 'descansar'] },
      { id: 'janela_vila', label: 'Janela para a praça', x: 0, y: 5, kind: 'janela', offers: ['observar'] },
      { id: 'bebedouro', label: 'Bebedouro', x: 10, y: 7, kind: 'bebedouro', offers: ['beber'] },
    ],
    resources: [{ id: 'papel_biblioteca', material: 'papel', label: 'folhas de rascunho', at: 'mesa_estudo', stock: 6, regrowHours: 24 }],
    // Real public-domain works on the shelves (verified on Wikisource and the Art Institute, 01/12).
    discoverables: [
      { id: 'livro_alienista', label: 'O Alienista, de Machado de Assis (1882)', detail: 'Um volume fino de lombada verde.', at: 'literatura', when: {}, doc: 'wikisource:O Alienista' },
      { id: 'livro_dom_casmurro', label: 'Dom Casmurro, de Machado de Assis (1899)', detail: 'Encadernação gasta de tanto ser lida.', at: 'literatura', when: {}, doc: 'wikisource:Dom Casmurro' },
      { id: 'livro_bras_cubas', label: 'Memórias Póstumas de Brás Cubas, de Machado de Assis (1881)', detail: 'Na prateleira do meio.', at: 'literatura', when: {}, doc: 'wikisource:Memórias Póstumas de Brás Cubas' },
      { id: 'livro_iracema', label: 'Iracema, de José de Alencar (1865)', detail: 'Com uma pena desenhada na capa.', at: 'literatura', when: {}, doc: 'wikisource:Iracema' },
      { id: 'livro_cortico', label: 'O Cortiço, de Aluísio Azevedo (1890)', detail: 'Um livro grosso e escuro.', at: 'literatura', when: {}, doc: 'wikisource:O Cortiço' },
      { id: 'livro_cartomante', label: 'A Cartomante, conto de Machado de Assis (1884)', detail: 'Um conto curto, num volume de vários.', at: 'literatura', when: {}, doc: 'wikisource:A Cartomante' },
      { id: 'livro_lusiadas', label: 'Os Lusíadas, de Luís de Camões (1572)', detail: 'Edição antiga, papel amarelado.', at: 'literatura', when: {}, doc: 'wikisource:Os Lusíadas' },
      { id: 'livro_quincas', label: 'Quincas Borba, de Machado de Assis (1891)', detail: 'Ao lado de Dom Casmurro.', at: 'literatura', when: {}, doc: 'wikisource:Quincas Borba' },
      { id: 'livro_moreninha', label: 'A Moreninha, de Joaquim Manuel de Macedo (1844)', detail: 'Pequeno, de capa rosada.', at: 'literatura', when: {}, doc: 'wikisource:A Moreninha' },
      { id: 'arte_impressionismo', label: 'um livro de reproduções com um verbete sobre o impressionismo', detail: 'Abre numa página sobre pintura ao ar livre.', at: 'arte', when: {}, doc: 'wikipedia:6088' },
      { id: 'arte_cor', label: 'um volume sobre teoria das cores', detail: 'Com um círculo cromático na capa.', at: 'arte', when: {}, doc: 'wikipedia:22027' },
      { id: 'ciencia_luz', label: 'um volume sobre a luz e a óptica', detail: 'Com um prisma desenhado na lombada.', at: 'ciencia', when: {}, doc: 'wikipedia:29001' },
      { id: 'ciencia_botanica', label: 'um manual de botânica', detail: 'Cheio de desenhos de folhas e raízes.', at: 'ciencia', when: {}, doc: 'wikipedia:442' },
      { id: 'ciencia_alavanca', label: 'um livro de máquinas simples: alavancas, polias, engrenagens', detail: 'Ilustrado com esquemas.', at: 'ciencia', when: {}, doc: 'wikipedia:176056' },
    ],
    care: { beber: 'bebedouro', descansar: 'mesa de estudo' },
  },
  observatorio: {
    id: 'observatorio', label: 'Observatório', kind: 'construcao',
    description: 'Uma cúpula branca no alto da colina, com um telescópio grande, mapas do céu e uma janela aberta para as estrelas.', ambience: 'observatorio',
    size: { w: 10, h: 9 }, palette: { ground: '#8a8fa8', accent: '#3d4466' },
    features: [
      { id: 'telescopio_grande', label: 'Telescópio grande', x: 5, y: 4, kind: 'telescopio', offers: ['observar', 'explorar'] },
      { id: 'mapas_ceu', label: 'Mapas celestes', x: 0, y: 3, kind: 'mapas', offers: ['explorar', 'ler'] },
      { id: 'terraco', label: 'Terraço', x: 8, y: 7, kind: 'terraco', offers: ['observar', 'descansar'] },
    ],
    resources: [],
    discoverables: [
      { id: 'lua_crateras', label: 'a superfície da lua cheia de buracos redondos e sombras', detail: 'Pelo telescópio, a lua não é lisa.', at: 'telescopio_grande', when: { clearNight: true } },
      { id: 'aneis', label: 'um ponto de luz com um anel em volta', detail: 'Um dos pontos brilhantes, ampliado, tem um anel.', at: 'telescopio_grande', when: { clearNight: true, rare: 0.4 } },
      { id: 'meteoros', label: 'riscos de luz que cruzam o céu e somem', detail: 'Vários num intervalo curto.', at: 'terraco', when: { clearNight: true } },
      { id: 'mapa_constelacoes', label: 'um mapa com as constelações ligadas por linhas e nomes antigos', detail: 'Preso na parede, com anotações a lápis.', at: 'mapas_ceu', when: {}, doc: 'wikipedia:9501' },
    ],
    care: { descansar: 'terraço' },
  },
  museu: {
    id: 'museu', label: 'Museu da vila', kind: 'construcao',
    description: 'Um pequeno museu com salas de pintura, uma galeria vazia para novas exposições e um banco no meio.', ambience: 'museu',
    size: { w: 12, h: 9 }, palette: { ground: '#d8cfc0', accent: '#8a7a6a' },
    features: [
      { id: 'sala_impressionistas', label: 'Parede dos impressionistas', x: 4, y: 0, kind: 'parede_quadros', offers: ['explorar', 'observar'] },
      { id: 'sala_classicos', label: 'Parede dos clássicos', x: 0, y: 4, kind: 'parede_quadros', offers: ['explorar', 'observar'] },
      { id: 'galeria', label: 'Galeria de exposições', x: 8, y: 6, kind: 'galeria', offers: ['expor', 'observar'] },
      { id: 'banco_museu', label: 'Banco', x: 5, y: 4, kind: 'banco', offers: ['descansar', 'observar'] },
    ],
    resources: [],
    // Real paintings, public domain, Art Institute of Chicago (CC0 data; verified 01/12). She reads the
    // museum's record about them; she does not see the image unless a homologated visual model exists.
    discoverables: [
      { id: 'q_grande_jatte', label: 'Um domingo na Grande Jatte, de Georges Seurat (1884–86)', detail: 'Uma tela enorme feita de pontinhos de cor.', at: 'sala_impressionistas', when: {}, doc: 'arte_aic:27992' },
      { id: 'q_quarto', label: 'O quarto, de Vincent van Gogh (1889)', detail: 'Um quarto pequeno, de cores fortes.', at: 'sala_impressionistas', when: {}, doc: 'arte_aic:28560' },
      { id: 'q_ninfeias', label: 'Ninfeias, de Claude Monet (1906)', detail: 'Água e flores, sem horizonte.', at: 'sala_impressionistas', when: {}, doc: 'arte_aic:16568' },
      { id: 'q_rua_chuva', label: 'Rua de Paris, dia chuvoso, de Gustave Caillebotte (1877)', detail: 'Guarda-chuvas e pedras molhadas.', at: 'sala_impressionistas', when: {}, doc: 'arte_aic:20684' },
      { id: 'q_medas', label: 'Medas de trigo (fim do verão), de Claude Monet (1890–91)', detail: 'Montes de trigo na luz da tarde.', at: 'sala_impressionistas', when: {}, doc: 'arte_aic:64818' },
      { id: 'q_praia', label: 'A praia de Sainte-Adresse, de Claude Monet (1867)', detail: 'Barcos na areia e um céu grande.', at: 'sala_classicos', when: {}, doc: 'arte_aic:14598' },
      { id: 'q_macas', label: 'A cesta de maçãs, de Paul Cézanne (c. 1893)', detail: 'Uma mesa inclinada com frutas.', at: 'sala_classicos', when: {}, doc: 'arte_aic:111436' },
      { id: 'q_assuncao', label: 'A Assunção da Virgem, de El Greco (1577–79)', detail: 'Figuras alongadas subindo.', at: 'sala_classicos', when: {}, doc: 'arte_aic:87479' },
      { id: 'q_trem', label: 'Chegada do trem da Normandia, Gare Saint-Lazare, de Claude Monet (1877)', detail: 'Fumaça e ferro numa estação.', at: 'sala_classicos', when: {}, doc: 'arte_aic:16571' },
      { id: 'q_acrobatas', label: 'Acrobatas no Circo Fernando, de Pierre-Auguste Renoir (1879)', detail: 'Duas meninas no picadeiro.', at: 'sala_classicos', when: {}, doc: 'arte_aic:81558' },
    ],
    care: { descansar: 'banco' },
  },
};
export const regionIds = Object.keys(regions) as RegionId[];
// Paths between regions, in virtual minutes of walking (1 real minute = 6 virtual).
export const edges: Edge[] = [
  { a: 'casa', b: 'oficina', minutes: 15, path: 'caminho de cascalho ao lado de casa' },
  { a: 'casa', b: 'floresta', minutes: 30, path: 'trilha que entra na mata' },
  { a: 'casa', b: 'campos', minutes: 35, path: 'estrada de terra entre cercas' },
  { a: 'floresta', b: 'lago', minutes: 25, path: 'caminho de pedras ao longo do riacho' },
  { a: 'campos', b: 'lago', minutes: 30, path: 'trilha pela beira do campo' },
  { a: 'campos', b: 'observatorio', minutes: 40, path: 'subida longa até o topo da colina' },
  { a: 'campos', b: 'biblioteca', minutes: 45, path: 'estrada que desce até a vila' },
  { a: 'biblioteca', b: 'museu', minutes: 8, path: 'praça da vila' },
];
/** Shortest walk between two regions (Dijkstra over a tiny graph). */
export function route(from: RegionId, to: RegionId): { minutes: number; via: RegionId[] } | null {
  const dist = new Map<RegionId, number>([[from, 0]]);
  const prev = new Map<RegionId, RegionId>();
  const open = new Set<RegionId>(regionIds);
  while (open.size) {
    const u = [...open].filter((x) => dist.has(x)).sort((a, b) => dist.get(a)! - dist.get(b)!)[0];
    if (!u) break;
    open.delete(u);
    if (u === to) break;
    for (const e of edges.filter((e) => e.a === u || e.b === u)) {
      const v = e.a === u ? e.b : e.a;
      const d = dist.get(u)! + e.minutes;
      if (d < (dist.get(v) ?? Infinity)) { dist.set(v, d); prev.set(v, u); }
    }
  }
  if (!dist.has(to)) return null;
  const via: RegionId[] = [to];
  while (via[0] !== from) via.unshift(prev.get(via[0])!);
  return { minutes: dist.get(to)!, via };
}
/** Walking time with the body and the weather: rain, storms and tiredness slow her down. */
export function travelMinutes(base: number, vm: number, energia: number) {
  const c = weatherAt(vm).condition;
  const weather = c === 'tempestade' ? 1.6 : c === 'chuva_forte' || c === 'neve' ? 1.35 : c === 'chuva_leve' ? 1.15 : 1;
  const tired = energia < 25 ? 1.5 : energia < 45 ? 1.2 : 1;
  return Math.round(base * weather * tired);
}

// ── State she leaves in the world (small, in the singleton state) ───────────────────────────────
export type WorldState = {
  region: RegionId;
  /** first visit, virtual minutes */ visited: Partial<Record<RegionId, number>>;
  known: RegionId[];
  /** discoverable ids found, with when */ found: Record<string, number>;
  /** resource id (region:resource) → virtual minutes of each unit collected (last ones only) */ taken: Record<string, number[]>;
  materials: Record<string, number>;
  travel?: { from: RegionId; to: RegionId; departed: number; arrives: number; via: RegionId[] };
  at?: string;
  /** structures she builds outside (shared/structures.ts) */ structures?: { id: string; tipo: string; nome: string; regiao: RegionId; stage: number; status: 'aguardando_aprovacao' | 'em_construcao' | 'pronta' | 'abandonada'; startedAt: number }[];
  /** dishes she cooked and carries (eaten anywhere) */ pratos?: { id: string; nome: string; fome: number; sede: number; harmonia: number; textura: string; sabor: string }[];
};
export const initialWorld = (): WorldState => ({ region: 'casa', visited: { casa: 0 }, known: regionIds.filter((r) => regions[r].known), found: {}, taken: {}, materials: { farinha: 4, sal: 4, tecido: 3 } });
function hash(n: number) { let t = (n * 0x9e3779b1) >>> 0; t = Math.imul(t ^ (t >>> 16), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }
const strHash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Rained in the last 8 virtual hours. */
export function rainedRecently(vm: number) { for (let t = vm; t > vm - 480; t -= 60) if (isRaining(weatherAt(t).condition)) return true; return false; }
/** How many units of a resource are there now: stock minus what she took that has not grown back. */
export function available(regionId: RegionId, r: Resource, w: WorldState, vm: number) {
  if (r.seasons && !r.seasons.includes(seasonOf(vm))) return 0;
  const p = periodOf(vm);
  if (r.needs === 'noite' && !(p === 'noite' || p === 'madrugada')) return 0;
  if (r.needs === 'dia' && (p === 'noite' || p === 'madrugada')) return 0;
  if (r.needs === 'chuva_recente' && !rainedRecently(vm)) return 0;
  const taken = (w.taken[`${regionId}:${r.id}`] ?? []).filter((t) => vm - t < r.regrowHours * 60).length;
  return Math.max(0, r.stock - taken);
}
/** Do the conditions of a discoverable hold now? Rare ones depend on the virtual day (deterministic). */
export function holds(d: Discoverable, regionId: RegionId, vm: number) {
  const w = d.when;
  if (w.seasons && !w.seasons.includes(seasonOf(vm))) return false;
  const p = periodOf(vm);
  if (w.periods && !w.periods.includes(p)) return false;
  const c = weatherAt(vm).condition;
  if (w.weather && !w.weather.includes(c)) return false;
  if (w.afterRain && !rainedRecently(vm)) return false;
  if (w.clearNight && !((p === 'noite' || p === 'madrugada') && (c === 'limpo' || c === 'neblina'))) return false;
  if (w.rare !== undefined && hash(Math.floor(vm / DAY) * 977 + strHash(regionId + d.id)) >= w.rare) return false;
  return true;
}
/**
 * Exploring a spot: the first discoverable there (or anywhere in the region) whose conditions hold
 * now and that she has not found (once) — or one she found before that is happening again.
 * Nothing that does not exist in the world can be found.
 */
export function explore(regionId: RegionId, w: WorldState, vm: number, spot?: string | null) {
  const reg = regions[regionId];
  const pool = reg.discoverables.filter((d) => (!spot || d.at === spot) && holds(d, regionId, vm));
  const fresh = pool.filter((d) => !(d.id in w.found));
  const again = pool.filter((d) => d.id in w.found && !d.once && vm - w.found[d.id] > DAY);
  // Deterministic order: rotate by virtual hour so different visits show different things.
  const rot = (list: Discoverable[]) => list.length ? list[Math.floor(vm / 60 + strHash(regionId)) % list.length] : null;
  return { found: rot(fresh), repeat: fresh.length ? null : rot(again), features: spot ? [] : reg.features.map((f) => f.id) };
}
/** What she sees of the sky from the observatory, deterministic. */
export function skyReport(vm: number) {
  const s = skyAt(vm);
  const c = weatherAt(vm).condition;
  const p = periodOf(vm);
  const night = p === 'noite' || p === 'madrugada';
  if (!night) return 'é dia: o telescópio mostra só o céu claro';
  if (!(c === 'limpo' || c === 'neblina')) return 'nuvens cobrem o céu';
  return [s.moon, s.meteors ? 'uma chuva de meteoros cruza o céu' : 'muitas estrelas nítidas'].join(', ');
}
