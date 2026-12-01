// Virtual materials (01/12, "A World Beyond"). Simplified, coherent and verifiable rules: they are not
// the physics of the real world. Every property is a number the engine uses (inventions, cooking,
// perception), so nothing about a material is decided by a model.
export type Material = {
  label: string;
  color: string;
  texture: string;
  /** 0..1: how well it holds weight and shape. */ rigidity: number;
  /** relative units per component of size 1. */ weight: number;
  /** 0..1 */ flexibility: number;
  /** 0..1: resists wear. */ durability: number;
  /** holds water without leaking. */ watertight: boolean;
  /** hollow (can carry water as a tube). */ hollow?: boolean;
  /** lets light through. */ transparent?: boolean;
  /** 0..1: rings or vibrates when struck or plucked. */ resonance: number;
  /** emits light by itself (a virtual property of a few found materials). */ glows?: number;
  /** can be eaten (cooking ingredient). */ edible?: { fome: number; sede?: number; flavors: Partial<Record<Flavor, number>>; texture: string };
  /** how it is obtained in this world (shown when she asks). */ origin: string;
};
export type Flavor = 'doce' | 'salgado' | 'acido' | 'amargo' | 'umami' | 'aromatico' | 'fresco';
export const flavorLabel: Record<Flavor, string> = { doce: 'doce', salgado: 'salgado', acido: 'ácido', amargo: 'amargo', umami: 'umami', aromatico: 'aromático', fresco: 'fresco' };

export const materials: Record<string, Material> = {
  galho: { label: 'galho', color: '#8a5a3b', texture: 'casca áspera', rigidity: 0.55, weight: 1, flexibility: 0.35, durability: 0.5, watertight: false, resonance: 0.3, origin: 'chão da floresta' },
  madeira: { label: 'tábua de madeira', color: '#b07a4a', texture: 'lisa, com veios', rigidity: 0.8, weight: 2, flexibility: 0.2, durability: 0.75, watertight: false, resonance: 0.55, origin: 'oficina (a partir de galhos) ou estoque da oficina' },
  pedra: { label: 'pedra', color: '#8d8b86', texture: 'fria e granulada', rigidity: 0.95, weight: 4, flexibility: 0, durability: 0.95, watertight: true, resonance: 0.25, origin: 'campos, lago, floresta' },
  pedra_lisa: { label: 'pedra lisa', color: '#a7a39a', texture: 'polida pela água', rigidity: 0.95, weight: 3, flexibility: 0, durability: 0.95, watertight: true, resonance: 0.35, origin: 'margem do lago' },
  argila: { label: 'argila', color: '#b8775a', texture: 'úmida e moldável', rigidity: 0.45, weight: 2, flexibility: 0.6, durability: 0.4, watertight: true, resonance: 0.4, origin: 'margem do lago' },
  junco: { label: 'junco', color: '#9fae62', texture: 'liso e oco', rigidity: 0.35, weight: 0.3, flexibility: 0.7, durability: 0.4, watertight: true, hollow: true, resonance: 0.6, origin: 'beira do lago' },
  cipo: { label: 'cipó', color: '#6f7d3c', texture: 'fibroso', rigidity: 0.15, weight: 0.3, flexibility: 0.95, durability: 0.55, watertight: false, resonance: 0.5, origin: 'floresta' },
  folha: { label: 'folha', color: '#6aa84f', texture: 'fina e nervurada', rigidity: 0.05, weight: 0.1, flexibility: 0.9, durability: 0.1, watertight: false, resonance: 0.05, origin: 'floresta e jardim' },
  resina: { label: 'resina', color: '#d9a441', texture: 'pegajosa, cheiro forte', rigidity: 0.2, weight: 0.3, flexibility: 0.5, durability: 0.7, watertight: true, transparent: true, resonance: 0, origin: 'troncos da floresta' },
  concha: { label: 'concha', color: '#efe3cf', texture: 'lisa por dentro, rugosa por fora', rigidity: 0.7, weight: 0.3, flexibility: 0, durability: 0.8, watertight: true, resonance: 0.7, origin: 'margem do lago' },
  flor_amarela: { label: 'flor amarela', color: '#f2c94c', texture: 'pétalas macias', rigidity: 0, weight: 0.05, flexibility: 1, durability: 0.05, watertight: false, resonance: 0, origin: 'campos (primavera e verão)' },
  flor_azul: { label: 'flor azul', color: '#5b7fd6', texture: 'pétalas finas', rigidity: 0, weight: 0.05, flexibility: 1, durability: 0.05, watertight: false, resonance: 0, origin: 'colinas e lago' },
  flor_vermelha: { label: 'flor vermelha', color: '#d6455b', texture: 'pétalas aveludadas', rigidity: 0, weight: 0.05, flexibility: 1, durability: 0.05, watertight: false, resonance: 0, origin: 'floresta (bordas)' },
  pigmento_amarelo: { label: 'pigmento amarelo', color: '#e7b416', texture: 'pó fino', rigidity: 0, weight: 0.05, flexibility: 0, durability: 0.9, watertight: false, resonance: 0, origin: 'flores amarelas preparadas na oficina' },
  pigmento_azul: { label: 'pigmento azul', color: '#2f5fbf', texture: 'pó fino', rigidity: 0, weight: 0.05, flexibility: 0, durability: 0.9, watertight: false, resonance: 0, origin: 'flores azuis preparadas na oficina' },
  pigmento_vermelho: { label: 'pigmento vermelho', color: '#b8283c', texture: 'pó fino', rigidity: 0, weight: 0.05, flexibility: 0, durability: 0.9, watertight: false, resonance: 0, origin: 'flores vermelhas preparadas na oficina' },
  vidro: { label: 'vidro', color: '#cfe8ef', texture: 'liso e frio', rigidity: 0.85, weight: 1.5, flexibility: 0, durability: 0.35, watertight: true, transparent: true, resonance: 0.8, origin: 'estoque da oficina' },
  metal: { label: 'chapa de metal', color: '#9aa3ab', texture: 'liso e frio', rigidity: 0.95, weight: 3, flexibility: 0.2, durability: 0.95, watertight: true, resonance: 0.9, origin: 'estoque da oficina' },
  arame: { label: 'arame', color: '#b9bfc4', texture: 'fino e dobrável', rigidity: 0.3, weight: 0.4, flexibility: 0.8, durability: 0.85, watertight: false, resonance: 0.85, origin: 'estoque da oficina' },
  papel: { label: 'papel', color: '#f3ead7', texture: 'fino e seco', rigidity: 0.05, weight: 0.05, flexibility: 0.9, durability: 0.2, watertight: false, transparent: false, resonance: 0.1, origin: 'biblioteca e oficina' },
  tecido: { label: 'tecido', color: '#c9a7d8', texture: 'macio', rigidity: 0.05, weight: 0.2, flexibility: 1, durability: 0.5, watertight: false, resonance: 0.05, origin: 'baú de casa (retalhos)' },
  lamparina: { label: 'lamparina', color: '#e8c36a', texture: 'vidro morno', rigidity: 0.6, weight: 1, flexibility: 0, durability: 0.6, watertight: true, transparent: true, resonance: 0.3, glows: 0.7, origin: 'estoque da oficina' },
  musgo_luminoso: { label: 'musgo luminoso', color: '#9fe0b4', texture: 'úmido e macio, brilha fraco no escuro', rigidity: 0, weight: 0.1, flexibility: 1, durability: 0.3, watertight: false, resonance: 0, glows: 0.35, origin: 'floresta, em noites depois da chuva' },
  semente: { label: 'sementes', color: '#c8b07a', texture: 'pequenas e secas', rigidity: 0.3, weight: 0.05, flexibility: 0, durability: 0.7, watertight: false, resonance: 0.2, origin: 'colheitas e campos' },
  // Ingredients (cooking). Harvests from her garden and foraging; basic food stays free at home.
  morango: { label: 'morango', color: '#e2475f', texture: 'macio e suculento', rigidity: 0, weight: 0.1, flexibility: 0.5, durability: 0.1, watertight: false, resonance: 0, edible: { fome: 8, sede: 3, flavors: { doce: 0.8, acido: 0.3, fresco: 0.4 }, texture: 'suculenta' }, origin: 'jardim' },
  tomate: { label: 'tomate', color: '#e0574f', texture: 'casca lisa', rigidity: 0, weight: 0.2, flexibility: 0.4, durability: 0.15, watertight: false, resonance: 0, edible: { fome: 10, sede: 4, flavors: { acido: 0.6, umami: 0.5, doce: 0.2 }, texture: 'suculenta' }, origin: 'jardim' },
  cenoura: { label: 'cenoura', color: '#ef8c3a', texture: 'firme', rigidity: 0.4, weight: 0.2, flexibility: 0.1, durability: 0.4, watertight: false, resonance: 0.1, edible: { fome: 12, flavors: { doce: 0.5, fresco: 0.3 }, texture: 'crocante' }, origin: 'jardim' },
  alface: { label: 'alface', color: '#8cc76a', texture: 'folhas crespas', rigidity: 0, weight: 0.1, flexibility: 0.9, durability: 0.1, watertight: false, resonance: 0, edible: { fome: 6, sede: 4, flavors: { fresco: 0.8, amargo: 0.15 }, texture: 'crocante' }, origin: 'jardim' },
  lavanda: { label: 'lavanda', color: '#a98bd6', texture: 'ramos perfumados', rigidity: 0.1, weight: 0.05, flexibility: 0.8, durability: 0.4, watertight: false, resonance: 0, edible: { fome: 1, flavors: { aromatico: 0.9, amargo: 0.2 }, texture: 'seca' }, origin: 'jardim' },
  girassol: { label: 'sementes de girassol', color: '#7a6a3a', texture: 'pequenas e oleosas', rigidity: 0.3, weight: 0.05, flexibility: 0, durability: 0.7, watertight: false, resonance: 0.1, edible: { fome: 7, flavors: { salgado: 0.2, umami: 0.4 }, texture: 'crocante' }, origin: 'jardim' },
  cogumelo: { label: 'cogumelo', color: '#c9a27e', texture: 'macio e terroso', rigidity: 0.1, weight: 0.1, flexibility: 0.4, durability: 0.15, watertight: false, resonance: 0, edible: { fome: 9, flavors: { umami: 0.8, amargo: 0.1 }, texture: 'macia' }, origin: 'floresta, depois da chuva' },
  amora: { label: 'amora silvestre', color: '#5a2a4a', texture: 'pequena e suculenta', rigidity: 0, weight: 0.05, flexibility: 0.5, durability: 0.1, watertight: false, resonance: 0, edible: { fome: 5, sede: 2, flavors: { doce: 0.6, acido: 0.5 }, texture: 'suculenta' }, origin: 'bordas da floresta (verão e outono)' },
  mel: { label: 'mel', color: '#e5a823', texture: 'espesso', rigidity: 0, weight: 0.3, flexibility: 1, durability: 0.95, watertight: true, resonance: 0, edible: { fome: 6, flavors: { doce: 1, aromatico: 0.3 }, texture: 'cremosa' }, origin: 'campos floridos (primavera e verão)' },
  hortela: { label: 'hortelã', color: '#5fbf7f', texture: 'folhas perfumadas', rigidity: 0, weight: 0.05, flexibility: 0.9, durability: 0.15, watertight: false, resonance: 0, edible: { fome: 1, sede: 2, flavors: { fresco: 0.9, aromatico: 0.6 }, texture: 'macia' }, origin: 'beira do riacho' },
  farinha: { label: 'farinha', color: '#f1e9d6', texture: 'pó macio', rigidity: 0, weight: 0.3, flexibility: 0, durability: 0.8, watertight: false, resonance: 0, edible: { fome: 10, flavors: { doce: 0.1 }, texture: 'farinhenta' }, origin: 'despensa de casa (renovável)' },
  sal: { label: 'sal', color: '#f4f4f4', texture: 'cristais', rigidity: 0.2, weight: 0.05, flexibility: 0, durability: 1, watertight: false, resonance: 0, edible: { fome: 0, flavors: { salgado: 1 }, texture: 'granulada' }, origin: 'despensa de casa (renovável)' },
};
export const materialIds = Object.keys(materials);
export const isMaterial = (id: string) => Object.prototype.hasOwnProperty.call(materials, id);
/** Materials that the workshop turns into others (a simple process, done by the engine). */
export const preparations: Record<string, { from: Record<string, number>; to: Record<string, number>; label: string }> = {
  tabua: { from: { galho: 3 }, to: { madeira: 1 }, label: 'serrar galhos em tábua' },
  pigmento_amarelo: { from: { flor_amarela: 4 }, to: { pigmento_amarelo: 1 }, label: 'moer flores amarelas em pigmento' },
  pigmento_azul: { from: { flor_azul: 4 }, to: { pigmento_azul: 1 }, label: 'moer flores azuis em pigmento' },
  pigmento_vermelho: { from: { flor_vermelha: 4 }, to: { pigmento_vermelho: 1 }, label: 'moer flores vermelhas em pigmento' },
  papel: { from: { folha: 6 }, to: { papel: 1 }, label: 'prensar folhas em papel' },
};
