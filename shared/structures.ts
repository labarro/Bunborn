// Structures she can build in the regions outside (01/12, "A World Beyond", world building). Each type
// has stages with the materials each stage uses; large ones wait for the observer's approval because
// they change the world's map. The house rooms are not rebuilt (their layout engine is fixed); this is
// where the world can grow with her.
import type { RegionId } from './regions.ts';

export type StructureType = { label: string; regions: RegionId[]; stages: { name: string; needs: Record<string, number> }[]; large?: boolean; offers: string[]; description: string };
export const structureTypes: Record<string, StructureType> = {
  banco_externo: { label: 'Banco', regions: ['floresta', 'lago', 'campos', 'observatorio'], stages: [{ name: 'estrutura', needs: { madeira: 2 } }, { name: 'acabamento', needs: { resina: 1 } }], offers: ['descansar', 'observar'], description: 'Um banco para sentar e olhar.' },
  mirante: { label: 'Mirante', regions: ['campos', 'lago', 'floresta'], stages: [{ name: 'fundação', needs: { pedra: 3 } }, { name: 'estrutura', needs: { madeira: 3, galho: 2 } }, { name: 'acabamento', needs: { cipo: 2 } }], offers: ['observar'], description: 'Uma plataforma alta para ver longe.' },
  ponte: { label: 'Ponte', regions: ['floresta'], stages: [{ name: 'apoios', needs: { pedra: 2 } }, { name: 'tabuleiro', needs: { madeira: 3 } }, { name: 'corrimão', needs: { cipo: 2 } }], offers: ['observar'], description: 'Uma ponte sobre o riacho.' },
  caminho: { label: 'Caminho de pedras', regions: ['floresta', 'lago', 'campos'], stages: [{ name: 'traçado', needs: { pedra: 2 } }, { name: 'calçamento', needs: { pedra: 3, pedra_lisa: 2 } }], offers: [], description: 'Pedras assentadas numa trilha.' },
  canteiro_externo: { label: 'Canteiro', regions: ['campos', 'lago'], stages: [{ name: 'preparo', needs: { pedra: 2 } }, { name: 'terra', needs: { folha: 4 } }], offers: ['jardinar'], description: 'Um canteiro fora de casa.' },
  estufa: { label: 'Estufa', regions: ['campos', 'lago'], large: true, stages: [{ name: 'planejamento', needs: {} }, { name: 'fundação', needs: { pedra: 4 } }, { name: 'estrutura', needs: { madeira: 4, metal: 2 } }, { name: 'vidros', needs: { vidro: 4 } }, { name: 'acabamento', needs: { resina: 1 } }], offers: ['jardinar', 'observar'], description: 'Uma estufa de vidro para plantas.' },
  abrigo: { label: 'Abrigo', regions: ['floresta', 'campos', 'lago'], large: true, stages: [{ name: 'planejamento', needs: {} }, { name: 'fundação', needs: { pedra: 4 } }, { name: 'paredes', needs: { madeira: 5 } }, { name: 'telhado', needs: { madeira: 2, junco: 4 } }, { name: 'acabamento', needs: { tecido: 1 } }], offers: ['descansar', 'dormir'], description: 'Um pequeno abrigo para passar a noite fora de casa.' },
  galeria_externa: { label: 'Galeria ao ar livre', regions: ['campos', 'floresta'], large: true, stages: [{ name: 'planejamento', needs: {} }, { name: 'painéis', needs: { madeira: 4 } }, { name: 'cobertura', needs: { junco: 3, tecido: 1 } }], offers: ['expor', 'observar'], description: 'Painéis para expor obras fora de casa.' },
};
export type Structure = { id: string; tipo: string; nome: string; regiao: RegionId; stage: number; status: 'aguardando_aprovacao' | 'em_construcao' | 'pronta' | 'abandonada'; startedAt: number };
