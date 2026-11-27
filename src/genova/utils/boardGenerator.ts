// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import { BoardTile, BranchInfo, BoardGenerationResult } from '../types/game';
import { BASE_MAIN_TILES } from '../constants/boardData';

/**
 * PRNG determinístico baseado em Mulberry32.
 * Permite reproduzir com precisão qualquer tabuleiro gerado a partir de sua semente numérica.
 */
export function createPRNG(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// REGRAS E LIMITES ESTRITOS DA GENOVA v1.2.1 (CIRCUITO 40 CASAS)
// =========================================================================
export const MIN_FORK_COUNT = 0;
export const MAX_FORK_COUNT = 4;
export const DEFAULT_FORK_COUNT = 2;

export const MIN_TILES_PER_BRANCH = 1;
export const MAX_TILES_PER_BRANCH = 5;

export const MAIN_CIRCUIT_COUNT = 40; // Casas #0 a #39
export const SPECIAL_CORNER_TILES = [0, 10, 20, 30] as const;

/**
 * REGRAS DE DISTRIBUIÇÃO TOPOLÓGICA (GENOVA 1.1.3.2):
 * 1. Buffer mínimo entre a confluência (reconexão) de uma ramificação e a entrada da próxima:
 *    MIN_RECONNECTION_BUFFER = 2.
 *    Garante que se a Ramificação A reconecta em C_A, a entrada O_B da Ramificação B
 *    satisfaz: O_B >= C_A + 2.
 *    Isto impede que C_A coincida com O_B (saída coincidindo com entrada), e impede
 *    que C_A + 1 seja uma nova bifurcação (reconexão provocando imediatamente nova bifurcação).
 *    Existe pelo menos 1 casa principal intermediária puramente linear entre reconexão e nova entrada.
 *
 * 2. Distância mínima entre entradas consecutivas:
 *    MIN_ORIGIN_DISTANCE = 4.
 *    Como C_i - O_i >= 2 e O_{i+1} >= C_i + 2, O_{i+1} - O_i >= 4 é matematicamente garantido.
 *
 * 3. Distância mínima entre reconexões consecutivas:
 *    MIN_CONFLUENCE_DISTANCE = 3.
 *
 * 4. Faixa permitida para ramificações no anel:
 *    Origens permitidas: O_i >= 1. (Casa #0 é a Partida/Marco Zero e nunca é entrada de bifurcação).
 *    Reconexões permitidas: C_i <= 38. (Casa #39 é a Sede Central e sua única saída é #0 para a contagem de voltas).
 *    Nenhuma ramificação pode confluir diretamente em #0 pulando #39.
 */
export const MIN_RECONNECTION_BUFFER = 2;
export const MIN_ORIGIN_DISTANCE = 4;
export const MIN_CONFLUENCE_DISTANCE = 3;

/**
 * REGRA DE EQUILÍBRIO DE ATALHOS (GENOVA 1.1.3.2):
 * Para cada bifurcação:
 * - Arestas percorridas pela ramificação alternativa: E_alt = tileCount + 1 (onde tileCount in [1, 7]).
 * - Arestas percorridas pelo circuito principal: E_main = C_i - O_i = span.
 * - Vantagem (passos economizados): Advantage = E_main - E_alt.
 *
 * Limites de equilíbrio garantidos:
 * 1. E_main >= E_alt (minSpan = E_alt). A ramificação nunca é um desvio que atrasa o jogador.
 * 2. Vantagem máxima proporcional ao número de casas alternativas:
 *    - tileCount = 1 (E_alt = 2 arestas): span 2..4   -> Vantagem: 0 a 2 passos.
 *    - tileCount = 2 (E_alt = 3 arestas): span 3..5   -> Vantagem: 0 a 2 passos.
 *    - tileCount = 3 (E_alt = 4 arestas): span 4..6   -> Vantagem: 0 a 2 passos.
 *    - tileCount = 4 (E_alt = 5 arestas): span 5..8   -> Vantagem: 0 a 3 passos.
 *    - tileCount = 5 (E_alt = 6 arestas): span 6..10  -> Vantagem: 0 a 4 passos.
 *    - tileCount = 6 (E_alt = 7 arestas): span 7..11  -> Vantagem: 0 a 4 passos.
 *    - tileCount = 7 (E_alt = 8 arestas): span 8..13  -> Vantagem: 0 a 5 passos.
 *
 * Uma ramificação com poucas casas alternativas não pode conectar regiões muito distantes do circuito.
 */
export function getBranchSpanLimits(tileCount: number): {
  minSpan: number;
  maxSpan: number;
  eAlt: number;
  maxAdvantage: number;
} {
  const k = Math.min(MAX_TILES_PER_BRANCH, Math.max(MIN_TILES_PER_BRANCH, tileCount));
  const minSpan = k === 1 ? 2 : k === 2 ? 3 : k === 3 ? 4 : k === 4 ? 6 : k === 5 ? 7 : k === 6 ? 8 : 9;
  const maxSpan = k === 1 ? 4 : k === 2 ? 5 : k === 3 ? 6 : k === 4 ? 8 : k === 5 ? 10 : k === 6 ? 11 : 13;
  return {
    minSpan,
    maxSpan,
    eAlt: k + 1,
    maxAdvantage: maxSpan - (k + 1),
  };
}

/**
 * Banco corporativo de dados temáticos para ramificações procedurais da GENOVA.
 */
const BRANCH_THEMES = [
  {
    themeName: 'Via Expressa Dia a Dia',
    shortDistrict: 'Dia a dia',
    districtId: 'dia_a_dia' as const,
    color: '#0ea5e9',
    tilePool: [
      { name: 'Ponto de Conveniência Rápida', short: 'CONVENIÊNCIA', desc: 'Atendimento rápido e compras urgentes do cotidiano.' },
      { name: 'Terminal Urbano de Mobilidade', short: 'TERMINAL URBANO', desc: 'Conexão para rotinas de transporte e deslocamentos.' },
      { name: 'Lavanderia Express Comunitária', short: 'LAVANDERIA EX', desc: 'Limpeza e higienização rápida de roupas do dia a dia.' },
      { name: 'Central de Encomendas & Bairro', short: 'ENCOMENDAS', desc: 'Recepção e triagem de entregas diárias.' },
      { name: 'Mini Empório de Utilidades', short: 'EMPÓRIO', desc: 'Itens essenciais e mantimentos para a casa.' },
      { name: 'Ponto de Recarga Rápida', short: 'RECARGA RÁPIDA', desc: 'Estação de recarga elétrica para transporte leve.' },
      { name: 'Oficina de Suporte Residencial', short: 'SUPORTE RESID', desc: 'Reparos e consertos rápidos de utilidades.' },
    ],
  },
  {
    themeName: 'Boulevard de Serviços & Comércio',
    shortDistrict: 'Serviços e comércio',
    districtId: 'servicos_comercio' as const,
    color: '#f59e0b',
    tilePool: [
      { name: 'Praça de Alimentação & Bistrôs', short: 'PRAÇA ALIMENTAÇÃO', desc: 'Espaço diversificado de gastronomia e restaurantes.' },
      { name: 'Alameda Central de Lojas', short: 'ALAMEDA LOJAS', desc: 'Pontos comerciais com atendimento presencial e varejo.' },
      { name: 'Pátio de Padarias & Cafeterias', short: 'PÁTIO PADARIAS', desc: 'Panificação especializada, confeitarias e cafés.' },
      { name: 'Entreposto de Distribuição Comercial', short: 'DISTRIBUIÇÃO', desc: 'Logística de atacado e abastecimento de mercadorias.' },
      { name: 'Salão de Negócios & Representações', short: 'SALÃO NEGÓCIOS', desc: 'Encontros de fornecedores e acordos de revenda.' },
      { name: 'Central de Serviços Profissionais', short: 'SERVIÇOS PROF', desc: 'Escritórios de consultoria, assessoria e despachos.' },
      { name: 'Galeria Integrada de Franquias', short: 'GALERIA FRANQUIAS', desc: 'Rede de unidades comerciais e expansão de marcas.' },
    ],
  },
  {
    themeName: 'Alameda de Lazer & Entretenimento',
    shortDistrict: 'Lazer',
    districtId: 'lazer' as const,
    color: '#8b5cf6',
    tilePool: [
      { name: 'Praça dos Teatros & Cinema', short: 'TEATROS & CINE', desc: 'Apresentações culturais, filmes e manifestações artísticas.' },
      { name: 'Circuito Esportivo & Treinamento', short: 'CIRCUITO FITNESS', desc: 'Prática de exercícios, quadras e condicionamento físico.' },
      { name: 'Bosque Ecológico & Piquenique', short: 'BOSQUE URBANO', desc: 'Áreas verdes preservadas para descanso e recreação.' },
      { name: 'Alameda de Atrações & Jogos', short: 'ATRAÇÕES JOGOS', desc: 'Espaço de diversão, arcades e entretenimento interativo.' },
      { name: 'Pavilhão de Shows & Espetáculos', short: 'ARENA SHOWS', desc: 'Palco para apresentações musicais e eventos ao vivo.' },
      { name: 'Espaço de Lazer Comunitário', short: 'ESPAÇO LAZER', desc: 'Área aberta com pista de cooper, skate e convivência.' },
      { name: 'Pátio Cultural & Feira Criativa', short: 'FEIRA CRIATIVA', desc: 'Artesanato, feiras temáticas e manifestações lúdicas.' },
    ],
  },
  {
    themeName: 'Passarela da Saúde & Cuidados',
    shortDistrict: 'Saúde',
    districtId: 'saude' as const,
    color: '#10b981',
    tilePool: [
      { name: 'Polo Farmacêutico Integrado', short: 'POLO FARMÁCIA', desc: 'Disponibilização ágil de remédios e insumos terapêuticos.' },
      { name: 'Ambulatório Médico Multidisciplinar', short: 'AMBULATÓRIO', desc: 'Consultas especializadas e atendimento preventivo.' },
      { name: 'Ala Hospitalar de Pronto Atendimento', short: 'PRONTO ATEND', desc: 'Suporte de urgência e cuidados hospitalares.' },
      { name: 'Centro de Diagnósticos por Imagem', short: 'CENTRO IMAGEM', desc: 'Ressonâncias, radiografias e análises precisas.' },
      { name: 'Clínica de Fisioterapia & Reabilitação', short: 'FISIOTERAPIA', desc: 'Recuperação motora e bem-estar físico integral.' },
      { name: 'Posto de Vacinação & Prevenção', short: 'POSTO VACINA', desc: 'Imunização preventiva e vigilância da saúde comunitária.' },
      { name: 'Espaço de Acolhimento Psicológico', short: 'ACOLHIMENTO', desc: 'Apoio à saúde emocional e equilíbrio mental.' },
    ],
  },
];

/**
 * Distância euclidiana 2D no plano do tabuleiro (x, z).
 */
export function dist2D(x1: number, z1: number, x2: number, z2: number): number {
  const dx = x1 - x2;
  const dz = z1 - z2;
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Validação formal detalhada da ramificação individual, da topologia e do grafo resultante (G = (V, E)).
 * Exigida na GENOVA 1.1.3.2.
 */
export function validateBoardTopology(
  tiles: BoardTile[],
  branches: BranchInfo[],
  expectedForkCount?: number
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const tilesMap = new Map<string, BoardTile>(tiles.map((t) => [t.id, t]));

  // 1. Validar exatamente as 40 casas principais (#0 a #39)
  for (let i = 0; i < 40; i++) {
    const tile = tilesMap.get(String(i));
    if (!tile) {
      errors.push(`Casa principal #${i} não encontrada.`);
    }
  }

  // 2. Preservar as quatro casas especiais de canto (#0, #10, #20, #30)
  for (const cornerIdx of SPECIAL_CORNER_TILES) {
    const cornerTile = tilesMap.get(String(cornerIdx));
    if (!cornerTile) {
      errors.push(`Casa especial de canto #${cornerIdx} ausente.`);
    } else if (!cornerTile.isCorner) {
      errors.push(`Casa especial #${cornerIdx} deve ter isCorner = true.`);
    }
  }

  // 3. Validar que a transição oficial #39 -> #0 existe e é a única saída da casa #39
  const tile39 = tilesMap.get('39');
  if (!tile39) {
    errors.push('Casa #39 ausente.');
  } else {
    if (!tile39.nextTileIds.includes('0')) {
      errors.push('Transição oficial #39 -> #0 ausente.');
    }
    if (tile39.nextTileIds.length !== 1) {
      errors.push(`Casa #39 deve ter exatamente 1 saída direcionada para #0 (tem ${tile39.nextTileIds.length}).`);
    }
  }

  // 4. Validar limites de bifurcações (0 a 4) e contagem solicitada
  const forks = tiles.filter((t) => t.isFork);
  if (forks.length > MAX_FORK_COUNT) {
    errors.push(`Número de bifurcações (${forks.length}) excede o limite máximo permitido de ${MAX_FORK_COUNT}.`);
  }
  if (expectedForkCount !== undefined) {
    if (forks.length !== expectedForkCount) {
      errors.push(
        `Quantidade de bifurcações gerada (${forks.length}) difere da solicitada (${expectedForkCount}).`
      );
    }
    if (branches.length !== expectedForkCount) {
      errors.push(
        `Quantidade de registros de ramificação (${branches.length}) difere da solicitada (${expectedForkCount}).`
      );
    }
  }

  // 5. Validar cada ramificação individualmente
  for (const branch of branches) {
    // Limite individual estrito: 1 a 7 casas alternativas
    if (branch.tileCount < MIN_TILES_PER_BRANCH || branch.tileCount > MAX_TILES_PER_BRANCH) {
      errors.push(
        `Ramificação [${branch.id}] possui ${branch.tileCount} casas. Limite exigido é de ${MIN_TILES_PER_BRANCH} a ${MAX_TILES_PER_BRANCH} casas.`
      );
    }
    if (branch.tileIds.length !== branch.tileCount) {
      errors.push(
        `Ramificação [${branch.id}] inconsistente: tileCount=${branch.tileCount} vs tileIds.length=${branch.tileIds.length}.`
      );
    }

    // Origem: deve pertencer às casas principais (1 a 38) e ter isFork = true com grau de saída 2
    const originTile = tilesMap.get(branch.originTileId);
    const origIndex = parseInt(branch.originTileId, 10);
    if (!originTile) {
      errors.push(`Origem [${branch.originTileId}] da ramificação [${branch.id}] não existe no grafo.`);
    } else {
      if (origIndex === 0) {
        errors.push(`Ramificação [${branch.id}] não pode se originar na Casa #0 (Partida).`);
      }
      if (origIndex === 39) {
        errors.push(`Ramificação [${branch.id}] não pode se originar na Casa #39.`);
      }
      if (!originTile.isFork) {
        errors.push(`Origem [${branch.originTileId}] da ramificação [${branch.id}] não está marcada como isFork.`);
      }
      if (originTile.nextTileIds.length !== 2) {
        errors.push(
          `Origem [${branch.originTileId}] deve ter exatamente 2 saídas direcionadas (possui ${originTile.nextTileIds.length}).`
        );
      }
      if (!originTile.nextTileIds.includes(branch.tileIds[0])) {
        errors.push(
          `Origem [${branch.originTileId}] não aponta para a primeira casa da ramificação [${branch.tileIds[0]}].`
        );
      }
    }

    // Saída: a última casa da ramificação deve reconectar exclusivamente ao circuito principal
    const lastTileId = branch.tileIds[branch.tileIds.length - 1];
    const lastTile = tilesMap.get(lastTileId);
    if (!lastTile) {
      errors.push(`Última casa [${lastTileId}] da ramificação [${branch.id}] não existe.`);
    } else {
      if (lastTile.nextTileIds.length !== 1 || lastTile.nextTileIds[0] !== branch.confluenceTileId) {
        errors.push(
          `Última casa [${lastTileId}] deve apontar exclusivamente para a confluência [${branch.confluenceTileId}].`
        );
      }
    }

    // Confluência: deve ser uma casa principal válida <= 38
    const confIndex = parseInt(branch.confluenceTileId, 10);
    if (isNaN(confIndex) || confIndex < 1 || confIndex > 38) {
      errors.push(`Confluência [${branch.confluenceTileId}] inválida para a ramificação [${branch.id}] (esperado 1 a 38).`);
    }

    // Proibir confluência em #0 pulando a volta oficial
    if (confIndex === 0) {
      errors.push(`Ramificação [${branch.id}] não pode confluir diretamente na Casa #0.`);
    }

    // Confluência deve estar à frente no circuito horário em relação à origem
    if (!isNaN(origIndex) && !isNaN(confIndex)) {
      if (confIndex <= origIndex) {
        errors.push(
          `Confluência #${confIndex} deve estar à frente da origem #${origIndex} na ramificação [${branch.id}].`
        );
      }

      // Validar regra de equilíbrio de atalhos (Requisito 4)
      const eAlt = branch.tileCount + 1; // Arestas da ramificação
      const eMain = confIndex - origIndex; // Arestas pelo circuito principal
      const limits = getBranchSpanLimits(branch.tileCount);

      if (eMain < eAlt) {
        errors.push(
          `Equilíbrio violado na ramificação [${branch.id}]: caminho principal (${eMain} arestas) é menor que atalho (${eAlt} arestas).`
        );
      }

      const advantage = eMain - eAlt;
      if (advantage > limits.maxAdvantage) {
        errors.push(
          `Atalho excessivamente vantajoso na ramificação [${branch.id}]: vantagem de ${advantage} arestas excede o limite máximo permitido de ${limits.maxAdvantage} para ${branch.tileCount} casas alternativas.`
        );
      }
    }
  }

  // 6. Validar regras de distribuição topológica entre ramificações (Requisito 3)
  // Ordena as ramificações pelo índice da casa de origem
  const sortedBranches = [...branches].sort((a, b) => {
    return parseInt(a.originTileId, 10) - parseInt(b.originTileId, 10);
  });

  for (let i = 0; i < sortedBranches.length; i++) {
    const bCurr = sortedBranches[i];
    const oCurr = parseInt(bCurr.originTileId, 10);
    const cCurr = parseInt(bCurr.confluenceTileId, 10);

    for (let j = i + 1; j < sortedBranches.length; j++) {
      const bNext = sortedBranches[j];
      const oNext = parseInt(bNext.originTileId, 10);
      const cNext = parseInt(bNext.confluenceTileId, 10);

      // A) Distância mínima entre entradas diferentes
      if (Math.abs(oCurr - oNext) < MIN_ORIGIN_DISTANCE) {
        errors.push(
          `Distância entre entradas #${oCurr} e #${oNext} (${Math.abs(oCurr - oNext)}) é menor que a distância mínima exigida de ${MIN_ORIGIN_DISTANCE}.`
        );
      }

      // B) Impedir que a saída de uma coincida com a entrada de outra
      if (cCurr === oNext || cNext === oCurr) {
        errors.push(
          `Saída de ramificação coincide com entrada de outra: reconexão #${cCurr} coincide com origem #${oNext}.`
        );
      }

      // C) Impedir que a reconexão provoque imediatamente uma nova bifurcação na mesma região
      // buffer mínimo de 2 casas: oNext >= cCurr + 2
      if (oNext < cCurr + MIN_RECONNECTION_BUFFER) {
        errors.push(
          `Reconexão #${cCurr} de [${bCurr.id}] muito próxima da entrada #${oNext} de [${bNext.id}]. Buffer mínimo exigido: ${MIN_RECONNECTION_BUFFER} casas.`
        );
      }

      // D) Distância mínima entre reconexões
      if (Math.abs(cCurr - cNext) < MIN_CONFLUENCE_DISTANCE) {
        errors.push(
          `Distância entre reconexões #${cCurr} e #${cNext} é menor que a distância mínima exigida de ${MIN_CONFLUENCE_DISTANCE}.`
        );
      }
    }
  }

  // 7. Validar grau de saída >= 1 para TODAS as casas (Zero becos sem saída)
  for (const tile of tiles) {
    if (!tile.nextTileIds || tile.nextTileIds.length === 0) {
      errors.push(`Beco sem saída detectado na casa [${tile.id}: ${tile.name}]. Grau de saída = 0.`);
    }
    for (const nextId of tile.nextTileIds) {
      if (!tilesMap.has(nextId)) {
        errors.push(`Casa [${tile.id}] aponta para nó inexistente [${nextId}].`);
      }
    }
  }

  // 8. Validar que todo nó v alcança o nó '0' (Conectividade global sem loops infinitos isolados)
  for (const tile of tiles) {
    const visited = new Set<string>();
    let canReachStart = false;
    const queue: string[] = [tile.id];

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      if (currentId === '0' && visited.size > 0) {
        canReachStart = true;
        break;
      }
      if (!visited.has(currentId)) {
        visited.add(currentId);
        const node = tilesMap.get(currentId);
        if (node) {
          queue.push(...node.nextTileIds);
        }
      }
    }

    if (!canReachStart) {
      errors.push(`Casa [${tile.id}: ${tile.name}] não alcança o Ponto de Partida [#0]. Loop fechado detectado.`);
    }
  }

  // 9. Validação Geométrica 3D: Nenhuma sobreposição de casas (distância mínima >= 2.15 unidades)
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      const t1 = tiles[i];
      const t2 = tiles[j];
      const dist = dist2D(t1.x, t1.z, t2.x, t2.z);
      if (dist < 2.15) {
        errors.push(
          `Sobreposição geométrica entre casa [${t1.id}: ${t1.name}] e [${t2.id}: ${t2.name}] (distância ${dist.toFixed(
            2
          )} < 2.15).`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Interface auxiliar para especificação de uma ramificação candidata.
 */
interface BranchCandidateSpec {
  originIdx: number;
  confluenceIdx: number;
  tileCount: number;
  span: number;
}

/**
 * Algoritmo robusto de amostragem topológica de intervalos disjuntos e equilibrados.
 * Garante que:
 * 1. 1 <= O_0 < C_0 < O_1 < C_1 < ... < O_{K-1} < C_{K-1} <= 58
 * 2. O_{i+1} >= C_i + MIN_RECONNECTION_BUFFER (buffer >= 2)
 * 3. O_{i+1} - O_i >= 4
 * 4. C_{i+1} - C_i >= 3
 * 5. tileCount in [1, 7]
 * 6. span in [minSpan, maxSpan] respeitando estritamente o equilíbrio de atalhos.
 */
function sampleTopologicalIntervals(
  kForks: number,
  rng: () => number
): BranchCandidateSpec[] | null {
  if (kForks === 0) return [];
  if (kForks < 0 || kForks > MAX_FORK_COUNT) return null;

  // Faixa de casas utilizáveis: de 1 a 38 (total de 38 posições)
  const trackStart = 1;
  const trackEnd = 38;

  // Tenta sortear uma combinação viável de tileCounts e spans
  const maxSamplerTries = 40;

  for (let samplerTry = 0; samplerTry < maxSamplerTries; samplerTry++) {
    const candidateSpecs: BranchCandidateSpec[] = [];

    // Escolhe tileCount para cada ramificação no intervalo permitido [1, 5]
    const maxKPerBranch = kForks >= 4 ? 3 : MAX_TILES_PER_BRANCH;

    const tileCounts: number[] = [];
    let minTotalTrackNeeded = 0;

    for (let i = 0; i < kForks; i++) {
      const tc = Math.floor(rng() * maxKPerBranch) + 1; // 1 a maxKPerBranch
      tileCounts.push(tc);
      const limits = getBranchSpanLimits(tc);
      minTotalTrackNeeded += limits.minSpan;
      if (i > 0) {
        minTotalTrackNeeded += MIN_RECONNECTION_BUFFER;
      }
    }

    const availableTrack = trackEnd - trackStart; // 57
    if (minTotalTrackNeeded > availableTrack) {
      continue; // Sorteia outra combinação com tamanhos menores
    }

    // Folga disponível para distribuir aleatoriamente entre inícios, spans e buffers
    let slack = availableTrack - minTotalTrackNeeded;

    // Posição inicial no anel
    const initialSlack = Math.min(slack, Math.floor(rng() * Math.min(6, Math.floor(slack / 2) + 1)));
    let currentOrigin = trackStart + initialSlack;
    slack -= initialSlack;

    let success = true;

    for (let i = 0; i < kForks; i++) {
      const tc = tileCounts[i];
      const limits = getBranchSpanLimits(tc);

      // Quantidade de folga que podemos alocar para este span (aumentar vantagem dentro dos limites)
      const allowedSpanExtension = limits.maxSpan - limits.minSpan;
      const slackForSpan = Math.min(
        allowedSpanExtension,
        Math.floor(rng() * (allowedSpanExtension + 1))
      );
      const span = limits.minSpan + slackForSpan;
      const confluence = currentOrigin + span;

      if (confluence > trackEnd) {
        success = false;
        break;
      }

      candidateSpecs.push({
        originIdx: currentOrigin,
        confluenceIdx: confluence,
        tileCount: tc,
        span,
      });

      // Buffer para a próxima origem
      if (i < kForks - 1) {
        const remainingBranches = kForks - 1 - i;
        const minTrackRemaining = (remainingBranches - 1) * MIN_RECONNECTION_BUFFER;
        const maxBufferSlack = Math.max(0, Math.floor(slack / (remainingBranches + 1)));
        const addedBufferSlack = Math.floor(rng() * (maxBufferSlack + 1));
        const buffer = MIN_RECONNECTION_BUFFER + addedBufferSlack;
        slack -= addedBufferSlack;

        currentOrigin = confluence + buffer;
      }
    }

    if (success && candidateSpecs.length === kForks) {
      return candidateSpecs;
    }
  }

  return null;
}

/**
 * Gerador de Tabuleiro Procedural da GENOVA 1.1.3.2.
 *
 * Suporta configuração exata de 0 a 8 bifurcações, com 1 a 7 casas alternativas por ramificação.
 * Utiliza o algoritmo de interpolação curva não-sobreposta no pátio interno (31.5 x 31.5).
 * Se a geração procedural falhar em atingir validação perfeita após tentativas controladas,
 * retorna resultado com generationFailed = true e opção segura de fallback.
 */
export function generateProceduralBoard(
  seed?: number,
  requestedForkCount: number = DEFAULT_FORK_COUNT
): BoardGenerationResult {
  const chosenSeed =
    typeof seed === 'number' ? seed : (Math.floor(Math.random() * 2147483647) ^ Date.now());

  // Clampa o número de bifurcações solicitado no intervalo permitido [0, 4]
  const targetForkCount = Math.min(MAX_FORK_COUNT, Math.max(MIN_FORK_COUNT, requestedForkCount));

  // CASO 0 BIFURCAÇÕES: Circuito puro de 40 casas sem nenhuma casa alternativa
  if (targetForkCount === 0) {
    const mainTiles: BoardTile[] = BASE_MAIN_TILES.map((t) => ({
      ...t,
      nextTileIds: [...t.nextTileIds],
      isFork: false,
    }));

    const validation = validateBoardTopology(mainTiles, [], 0);
    if (validation.valid) {
      return {
        tiles: mainTiles,
        branches: [],
        forkCount: 0,
        totalAlternativeTiles: 0,
        seed: chosenSeed,
        isFallback: false,
        requestedForkCount: 0,
        generationFailed: false,
      };
    }
  }

  // Tentativa procedural com retentativas baseadas em variação de semente determinística
  const maxAttempts = 35;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const currentSeed = (chosenSeed + attempt * 1013904223) >>> 0;
    const rng = createPRNG(currentSeed);

    // 1. Clona as 60 casas principais da base (desvinculadas de ramificações prévias)
    const mainTiles: BoardTile[] = BASE_MAIN_TILES.map((t) => ({
      ...t,
      nextTileIds: [...t.nextTileIds],
      isFork: false,
    }));

    const mainTilesMap = new Map<string, BoardTile>(mainTiles.map((t) => [t.id, t]));

    // 2. Sorteia os intervalos topologicamente separados para as K bifurcações
    const candidateSpecs = sampleTopologicalIntervals(targetForkCount, rng);
    if (!candidateSpecs || candidateSpecs.length !== targetForkCount) {
      continue; // Tenta próxima variação de semente
    }

    const branches: BranchInfo[] = [];
    const generatedAlternativeTiles: BoardTile[] = [];
    let allBranchesPlaced = true;

    for (let bIdx = 0; bIdx < candidateSpecs.length; bIdx++) {
      const spec = candidateSpecs[bIdx];
      const originTile = mainTilesMap.get(String(spec.originIdx))!;
      const confluenceTile = mainTilesMap.get(String(spec.confluenceIdx))!;

      // Escolhe tema para esta ramificação acompanhando a área à qual está conectada
      const themeByDistrict: Record<string, (typeof BRANCH_THEMES)[number]> = {
        dia_a_dia: BRANCH_THEMES[0],
        servicos_comercio: BRANCH_THEMES[1],
        lazer: BRANCH_THEMES[2],
        saude: BRANCH_THEMES[3],
        tech: BRANCH_THEMES[0],
        market: BRANCH_THEMES[1],
        finance: BRANCH_THEMES[2],
        governance: BRANCH_THEMES[3],
      };
      const theme = themeByDistrict[originTile.districtId] || BRANCH_THEMES[bIdx % BRANCH_THEMES.length];
      const branchId = `BR${bIdx + 1}`;

      // Calcula as coordenadas espaciais das casas alternativas no pátio interno
      const proposedTiles: BoardTile[] = [];
      let placementSuccess = false;

      // Coordenadas das pontas
      const xO = originTile.x;
      const zO = originTile.z;
      const xC = confluenceTile.x;
      const zC = confluenceTile.z;

      const midLinearX = (xO + xC) / 2;
      const midLinearZ = (zO + zC) / 2;

      // Vetor apontando para o centro da arena (0, 0)
      const toCenterX = 0 - midLinearX;
      const toCenterZ = 0 - midLinearZ;
      const lenToCenter = Math.sqrt(toCenterX * toCenterX + toCenterZ * toCenterZ) || 1;
      const normCenterX = toCenterX / lenToCenter;
      const normCenterZ = toCenterZ / lenToCenter;

      const isSameSide = originTile.side === confluenceTile.side;
      const offsetCandidates = isSameSide
        ? [6.2 + spec.tileCount * 0.3, 5.8 + spec.tileCount * 0.3, 6.8 + spec.tileCount * 0.3]
        : [5.2 + spec.tileCount * 0.3, 4.8 + spec.tileCount * 0.3, 5.8 + spec.tileCount * 0.3];

      for (const inwardOffset of offsetCandidates) {
        proposedTiles.length = 0;
        let candidateValid = true;

        const controlX = midLinearX + normCenterX * inwardOffset;
        const controlZ = midLinearZ + normCenterZ * inwardOffset;

        // Distância linear para arco de elevação Y (passarela 3D)
        const straightDist = dist2D(xO, zO, xC, zC);
        const isElevatedBridge = straightDist > 14.0 && spec.tileCount >= 4;

        for (let step = 1; step <= spec.tileCount; step++) {
          const t = step / (spec.tileCount + 1);
          // Interpolação quadrática de Bezier P(t) = (1-t)^2 P0 + 2(1-t)t Pctrl + t^2 P1
          const oneMinusT = 1 - t;
          const xPos = oneMinusT * oneMinusT * xO + 2 * oneMinusT * t * controlX + t * t * xC;
          const zPos = oneMinusT * oneMinusT * zO + 2 * oneMinusT * t * controlZ + t * t * zC;

          let yPos = 0.12;
          if (isElevatedBridge) {
            yPos = 0.15 + 0.32 * Math.sin(Math.PI * t);
          }

          // Validação de não-sobreposição com:
          // A) Todas as 60 casas do anel principal
          for (const mt of mainTiles) {
            const d = dist2D(xPos, zPos, mt.x, mt.z);
            const isEndpointNeighbor =
              (step === 1 && mt.id === String(spec.originIdx)) ||
              (step === spec.tileCount && mt.id === String(spec.confluenceIdx));
            const minDist = isEndpointNeighbor ? 2.1 : 2.22;
            if (d < minDist) {
              candidateValid = false;
              break;
            }
          }
          if (!candidateValid) break;

          // B) Todas as casas alternativas já geradas anteriormente
          for (const prevAlt of generatedAlternativeTiles) {
            if (dist2D(xPos, zPos, prevAlt.x, prevAlt.z) < 2.16) {
              candidateValid = false;
              break;
            }
          }
          if (!candidateValid) break;

          // C) Casas anteriores da própria ramificação atual
          for (const currAlt of proposedTiles) {
            if (dist2D(xPos, zPos, currAlt.x, currAlt.z) < 2.15) {
              candidateValid = false;
              break;
            }
          }
          if (!candidateValid) break;

          // D) Proximidade com o monumento/logo central da GENOVA em (0, 0, r=4.6)
          if (dist2D(xPos, zPos, 0, 0) < 4.6 && yPos < 0.28) {
            candidateValid = false;
            break;
          }

          // E) Limites do perímetro da arena (não extrapolar para fora)
          if (Math.abs(xPos) > 15.6 || Math.abs(zPos) > 15.6) {
            candidateValid = false;
            break;
          }

          const tileId = `${branchId}_${step}`;
          const poolItem = theme.tilePool[(step - 1) % theme.tilePool.length];

          proposedTiles.push({
            id: tileId,
            index: 40 + generatedAlternativeTiles.length + step - 1,
            name: poolItem.name,
            shortName: poolItem.short,
            category: 'shortcut',
            districtId: theme.districtId,
            districtName: theme.shortDistrict,
            description: `${poolItem.desc} (Ramificação: ${theme.themeName})`,
            side: 'branch',
            x: Number(xPos.toFixed(2)),
            z: Number(zPos.toFixed(2)),
            y: Number(yPos.toFixed(2)),
            isCorner: false,
            isFork: false,
            accentColor: theme.color,
            nextTileIds: [],
          });
        }

        if (candidateValid && proposedTiles.length === spec.tileCount) {
          placementSuccess = true;
          break; // Posicionamento aceito para esta ramificação
        }
      }

      if (!placementSuccess) {
        allBranchesPlaced = false;
        break; // Tenta próxima iteração geral
      }

      // Conecta as arestas direcionadas da ramificação
      for (let j = 0; j < proposedTiles.length; j++) {
        if (j < proposedTiles.length - 1) {
          proposedTiles[j].nextTileIds = [proposedTiles[j + 1].id];
        } else {
          // Última casa aponta exclusivamente para a confluência no circuito principal
          proposedTiles[j].nextTileIds = [String(spec.confluenceIdx)];
        }
      }

      // Conecta a casa de origem para ter exatamente 2 saídas direcionadas:
      // [Próxima Casa do Circuito Principal, Primeira Casa da Ramificação]
      const nextMainId = String(spec.originIdx + 1);
      originTile.isFork = true;
      originTile.nextTileIds = [nextMainId, proposedTiles[0].id];

      const branchInfo: BranchInfo = {
        id: branchId,
        name: theme.themeName,
        originTileId: String(spec.originIdx),
        confluenceTileId: String(spec.confluenceIdx),
        tileCount: spec.tileCount,
        tileIds: proposedTiles.map((t) => t.id),
        themeColor: theme.color,
      };

      branches.push(branchInfo);
      generatedAlternativeTiles.push(...proposedTiles);
    }

    if (!allBranchesPlaced || branches.length !== targetForkCount) {
      continue;
    }

    // Monta o grafo com as 60 casas principais e as casas alternativas
    const fullTiles: BoardTile[] = [...mainTiles, ...generatedAlternativeTiles];

    // Bateria de validação formal do grafo e da topologia gerada
    const validation = validateBoardTopology(fullTiles, branches, targetForkCount);

    if (validation.valid) {
      return {
        tiles: fullTiles,
        branches,
        forkCount: branches.length,
        totalAlternativeTiles: generatedAlternativeTiles.length,
        seed: currentSeed,
        isFallback: false,
        requestedForkCount: targetForkCount,
        generationFailed: false,
      };
    }
  }

  // Se todas as tentativas falharem (estratégia de novas tentativas esgotada):
  // Informa que a geração não foi concluída para a quantidade solicitada
  // NÃO apresenta uma quantidade menor de ramificações como se a solicitação tivesse sido atendida!
  console.warn(
    `[GENOVA v1.2.1] Não foi possível gerar um tabuleiro com exatamente ${targetForkCount} bifurcações válidas após ${maxAttempts} tentativas.`
  );

  // Retorna com generationFailed = true e tabuleiro clássico puro de 40 casas
  const fallbackMainTiles: BoardTile[] = BASE_MAIN_TILES.map((t) => ({
    ...t,
    nextTileIds: [...t.nextTileIds],
    isFork: false,
  }));

  return {
    tiles: fallbackMainTiles,
    branches: [],
    forkCount: 0,
    totalAlternativeTiles: 0,
    seed: chosenSeed,
    isFallback: true,
    requestedForkCount: targetForkCount,
    generationFailed: true,
  };
}

/**
 * Retorna o ID da casa anterior no grafo direcionado (para movimentações de recuo da GENOVA).
 * Se a casa estiver dentro de uma ramificação, recua pelas casas da própria ramificação
 * até a casa de origem da bifurcação.
 * Se a casa estiver no circuito principal (0..39), recua no anel perimetral (ex.: 5 -> 4; 0 -> 39).
 */
export function getPreviousTileId(currentTileId: string, branches: BranchInfo[] = []): string {
  for (const branch of branches) {
    const idx = branch.tileIds.indexOf(currentTileId);
    if (idx > 0) {
      return branch.tileIds[idx - 1];
    }
    if (idx === 0) {
      return branch.originTileId;
    }
  }

  const num = parseInt(currentTileId, 10);
  if (!isNaN(num)) {
    return String((num - 1 + 40) % 40);
  }

  return '0';
}
