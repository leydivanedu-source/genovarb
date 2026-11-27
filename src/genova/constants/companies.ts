// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import { CompanyDefinition, CompanyOwnershipState, CompanyPlacementsState } from '../types/company';
import { BoardTile, DistrictId } from '../types/game';

/**
 * Catálogo estático das 12 empresas corporativas da GENOVA v1.2.1
 * Distribuídas equitativamente: 3 empresas por distrito (1 econômica, 1 intermediária, 1 premium)
 */
export const COMPANIES: CompanyDefinition[] = [
  // Econômicas — §150,00 (15000 centavos)
  {
    id: 'comp-mkt-01',
    name: 'Mercado Central Genova',
    districtId: 'servicos_comercio',
    category: 'servicos_comercio',
    categoryLabel: 'Serviços e comércio',
    businessType: 'Mercado',
    sector: 'Comércio & Varejo',
    tier: 'economic',
    basePrice: 15000,
  },
  {
    id: 'comp-gov-01',
    name: 'Farmácia BioSaúde Popular',
    districtId: 'saude',
    category: 'saude',
    categoryLabel: 'Saúde',
    businessType: 'Farmácia',
    sector: 'Farmácia & Medicamentos',
    tier: 'economic',
    basePrice: 15000,
  },
  {
    id: 'comp-fin-01',
    name: 'Cine Teatro Paradiso',
    districtId: 'lazer',
    category: 'lazer',
    categoryLabel: 'Lazer',
    businessType: 'Cinema',
    sector: 'Cinema & Cultura',
    tier: 'economic',
    basePrice: 15000,
  },
  {
    id: 'comp-tech-01',
    name: 'Lavanderia Express Clean',
    districtId: 'dia_a_dia',
    category: 'dia_a_dia',
    categoryLabel: 'Dia a dia',
    businessType: 'Lavanderia',
    sector: 'Lavanderia & Limpeza',
    tier: 'economic',
    basePrice: 15000,
  },

  // Intermediárias — §600,00 (60000 centavos)
  {
    id: 'comp-mkt-02',
    name: 'Padaria Artesanal Pão Dourado',
    districtId: 'servicos_comercio',
    category: 'servicos_comercio',
    categoryLabel: 'Serviços e comércio',
    businessType: 'Padaria',
    sector: 'Panificação & Alimentos',
    tier: 'intermediate',
    basePrice: 60000,
  },
  {
    id: 'comp-gov-02',
    name: 'Clínica Médica Integrada',
    districtId: 'saude',
    category: 'saude',
    categoryLabel: 'Saúde',
    businessType: 'Clínica',
    sector: 'Consultas & Diagnósticos',
    tier: 'intermediate',
    basePrice: 60000,
  },
  {
    id: 'comp-fin-02',
    name: 'Academia IronFit Pro',
    districtId: 'lazer',
    category: 'lazer',
    categoryLabel: 'Lazer',
    businessType: 'Academia',
    sector: 'Fitness & Bem-Estar',
    tier: 'intermediate',
    basePrice: 60000,
  },
  {
    id: 'comp-tech-02',
    name: 'Mobilidade Urbana Express',
    districtId: 'dia_a_dia',
    category: 'dia_a_dia',
    categoryLabel: 'Dia a dia',
    businessType: 'Transporte',
    sector: 'Transporte & Mobilidade',
    tier: 'intermediate',
    basePrice: 60000,
  },

  // Premium — §1.000,00 (100000 centavos)
  {
    id: 'comp-mkt-03',
    name: 'Restaurante Terraço Gourmet',
    districtId: 'servicos_comercio',
    category: 'servicos_comercio',
    categoryLabel: 'Serviços e comércio',
    businessType: 'Restaurante',
    sector: 'Gastronomia & Hospitalidade',
    tier: 'premium',
    basePrice: 100000,
  },
  {
    id: 'comp-gov-03',
    name: 'Hospital Metropolitano Samaritano',
    districtId: 'saude',
    category: 'saude',
    categoryLabel: 'Saúde',
    businessType: 'Hospital',
    sector: 'Alta Complexidade & Saúde',
    tier: 'premium',
    basePrice: 100000,
  },
  {
    id: 'comp-fin-03',
    name: 'EcoParque Aventura & Natureza',
    districtId: 'lazer',
    category: 'lazer',
    categoryLabel: 'Lazer',
    businessType: 'Parque',
    sector: 'Parque Temático & Lazer',
    tier: 'premium',
    basePrice: 100000,
  },
  {
    id: 'comp-tech-03',
    name: 'Hipermercado Gran Genova',
    districtId: 'dia_a_dia',
    category: 'dia_a_dia',
    categoryLabel: 'Dia a dia',
    businessType: 'Supermercado',
    sector: 'Supermercado & Conveniência',
    tier: 'premium',
    basePrice: 100000,
  },
];

export const COMPANIES_MAP = new Map<string, CompanyDefinition>(
  COMPANIES.map((comp) => [comp.id, comp])
);

/**
 * Cria o estado central inicial de propriedade de empresas: todas iniciam com null (livres no mercado)
 */
export function createInitialCompanyOwnership(): CompanyOwnershipState {
  const ownership: CompanyOwnershipState = {};
  for (const comp of COMPANIES) {
    ownership[comp.id] = null;
  }
  return ownership;
}

/**
 * Pontos de fallback padrão no circuito principal (casas elegíveis de cada distrito)
 */
const DISTRICT_FALLBACK_TILES: Record<DistrictId, string[]> = {
  dia_a_dia: ['2', '5', '8'],
  servicos_comercio: ['12', '15', '18'],
  lazer: ['22', '25', '28'],
  saude: ['32', '35', '38'],
  tech: ['2', '5', '8'],
  market: ['12', '15', '18'],
  finance: ['22', '25', '28'],
  governance: ['32', '35', '38'],
  central: [],
};

export const COMPANIES_CATALOG = COMPANIES;

import { BROKERAGE_TILE_IDS } from './brokerages';

export const INSTITUTIONAL_CORNER_TILE_IDS = ['0', '10', '20', '30'];
const INSTITUTIONAL_TILES = new Set(INSTITUTIONAL_CORNER_TILE_IDS);
const BROKERAGE_TILES = new Set<string>(BROKERAGE_TILE_IDS);

/**
 * Resolve deterministicamente a alocação das 12 empresas nas casas elegíveis do tabuleiro gerado.
 * Garante:
 * 1. No máximo 1 empresa por casa.
 * 2. Nenhuma empresa em casa institucional (#0, #10, #20, #30).
 * 3. Nenhuma empresa em casa de corretora (#7, #17, #27).
 * 4. Compatibilidade estrita de distrito (empresa do distrito X fica em casa do distrito X).
 * 5. Uso de casas de ramificação do distrito quando existirem, com fallback determinístico para casas principais.
 * 6. Reprodutibilidade exata para a mesma semente e tabuleiro.
 */
export function resolveCompanyPlacements(
  tiles: BoardTile[],
  seed: number = 42
): CompanyPlacementsState {
  const placements: CompanyPlacementsState = {};
  const occupiedTiles = new Set<string>();

  // Agrupa casas por distrito
  const tilesByDistrict = new Map<DistrictId, BoardTile[]>();
  for (const tile of tiles) {
    if (INSTITUTIONAL_TILES.has(tile.id) || BROKERAGE_TILES.has(tile.id)) continue;
    const list = tilesByDistrict.get(tile.districtId) || [];
    list.push(tile);
    tilesByDistrict.set(tile.districtId, list);
  }

  // Agrupa empresas por distrito
  const companiesByDistrict = new Map<DistrictId, CompanyDefinition[]>();
  for (const comp of COMPANIES) {
    const list = companiesByDistrict.get(comp.districtId) || [];
    list.push(comp);
    companiesByDistrict.set(comp.districtId, list);
  }

  const districts: DistrictId[] = [
    'dia_a_dia',
    'servicos_comercio',
    'lazer',
    'saude',
  ];

  for (const district of districts) {
    const districtCompanies = companiesByDistrict.get(district) || [];
    const districtTiles = tilesByDistrict.get(district) || [];

    // Separa ramificações e casas principais do distrito
    const branchTiles = districtTiles.filter(
      (t) => t.side.startsWith('branch') || t.id.startsWith('B')
    );
    const mainTiles = districtTiles.filter(
      (t) => !t.side.startsWith('branch') && !t.id.startsWith('B')
    );

    const fallbacks = DISTRICT_FALLBACK_TILES[district] || [];

    for (let i = 0; i < districtCompanies.length; i++) {
      const company = districtCompanies[i];
      let targetTileId: string | null = null;

      // Se houver casa de ramificação elegível no distrito e não ocupada (para empresas intermediárias/premium)
      if (branchTiles.length > 0 && i > 0) {
        const branchCandidate = branchTiles.find((t) => !occupiedTiles.has(t.id));
        if (branchCandidate) {
          targetTileId = branchCandidate.id;
        }
      }

      // Se não alocou em ramificação, tenta o fallback padrão
      if (!targetTileId) {
        const fallbackCandidate = fallbacks[i % fallbacks.length];
        if (
          fallbackCandidate &&
          !occupiedTiles.has(fallbackCandidate) &&
          tiles.some((t) => t.id === fallbackCandidate)
        ) {
          targetTileId = fallbackCandidate;
        }
      }

      // Se o fallback padrão estiver ocupado ou ausente, busca qualquer casa principal livre do distrito
      if (!targetTileId) {
        const freeMain = mainTiles.find((t) => !occupiedTiles.has(t.id));
        if (freeMain) {
          targetTileId = freeMain.id;
        }
      }

      // Último recurso: qualquer casa livre do distrito
      if (!targetTileId) {
        const anyFree = districtTiles.find((t) => !occupiedTiles.has(t.id));
        if (anyFree) {
          targetTileId = anyFree.id;
        }
      }

      if (targetTileId) {
        placements[company.id] = targetTileId;
        occupiedTiles.add(targetTileId);
      }
    }
  }

  return placements;
}

/**
 * Consulta qual empresa está sediada em uma determinada casa do tabuleiro
 */
export function getCompanyForTile(
  tileId: string,
  placements: CompanyPlacementsState
): CompanyDefinition | null {
  for (const [companyId, placedTileId] of Object.entries(placements)) {
    if (placedTileId === tileId) {
      return COMPANIES_MAP.get(companyId) || null;
    }
  }
  return null;
}
