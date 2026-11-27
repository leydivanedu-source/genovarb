// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import { BoardTile, PlayerColor } from '../types/game';

export const TOTAL_TILES = 40;
export const MAIN_CIRCUIT_TILES = 40;

export const AVAILABLE_COLORS: PlayerColor[] = [
  {
    id: 'blue',
    name: 'Azul Elétrico',
    hex: '#0284c7', // sky-600
    tailwindBg: 'bg-sky-600',
    tailwindText: 'text-sky-400',
    tailwindBorder: 'border-sky-500',
    glow: 'rgba(2, 132, 199, 0.6)',
  },
  {
    id: 'emerald',
    name: 'Esmeralda',
    hex: '#059669', // emerald-600
    tailwindBg: 'bg-emerald-600',
    tailwindText: 'text-emerald-400',
    tailwindBorder: 'border-emerald-500',
    glow: 'rgba(5, 150, 105, 0.6)',
  },
  {
    id: 'amber',
    name: 'Âmbar Solar',
    hex: '#d97706', // amber-600
    tailwindBg: 'bg-amber-600',
    tailwindText: 'text-amber-400',
    tailwindBorder: 'border-amber-500',
    glow: 'rgba(217, 119, 6, 0.6)',
  },
  {
    id: 'rose',
    name: 'Rubi Magenta',
    hex: '#e11d48', // rose-600
    tailwindBg: 'bg-rose-600',
    tailwindText: 'text-rose-400',
    tailwindBorder: 'border-rose-500',
    glow: 'rgba(225, 29, 72, 0.6)',
  },
  {
    id: 'purple',
    name: 'Ametista',
    hex: '#9333ea', // purple-600
    tailwindBg: 'bg-purple-600',
    tailwindText: 'text-purple-400',
    tailwindBorder: 'border-purple-500',
    glow: 'rgba(147, 51, 234, 0.6)',
  },
  {
    id: 'cyan',
    name: 'Ciano Cyber',
    hex: '#0891b2', // cyan-600
    tailwindBg: 'bg-cyan-600',
    tailwindText: 'text-cyan-400',
    tailwindBorder: 'border-cyan-500',
    glow: 'rgba(8, 145, 178, 0.6)',
  },
];

export const CLASSIC_BOARD_TILES: BoardTile[] = [
  // ==========================================
  // BORDA SUL (Casas #0 a #9) — Dia a dia
  // z = 18.0; x varia de -18.0 a +14.4 com passo de +3.6
  // Casa #0 é Vértice Institucional (Ponto de Partida)
  // ==========================================
  {
    id: '0',
    index: 0,
    name: 'Ponto de Partida',
    shortName: 'PARTIDA',
    category: 'start',
    districtId: 'central',
    districtName: 'Marco Zero',
    description: 'Início oficial do ciclo corporativo GENOVA. Contabiliza voltas.',
    side: 'bottom',
    x: -18.0,
    z: 18.0,
    isCorner: true,
    isFork: false,
    accentColor: '#10b981',
    nextTileIds: ['1'],
  },
  {
    id: '1',
    index: 1,
    name: 'Central de Conveniência Urbana',
    shortName: 'CONVENIÊNCIA',
    category: 'operations',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Ponto rápido de compras diárias, utilidades e suporte ao cotidiano.',
    side: 'bottom',
    x: -14.4,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#38bdf8',
    nextTileIds: ['2'],
  },
  {
    id: '2',
    index: 2,
    name: 'Estação de Mobilidade Integrada',
    shortName: 'MOBILIDADE',
    category: 'tech',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Terminal de transporte coletivo urbano e conexão diária entre bairros.',
    side: 'bottom',
    x: -10.8,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#38bdf8',
    nextTileIds: ['3'],
  },
  {
    id: '3',
    index: 3,
    name: 'Lavanderia & Cuidados Têxteis',
    shortName: 'LAVANDERIA',
    category: 'operations',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Serviços essenciais de limpeza, lavanderia expressa e cuidados diários.',
    side: 'bottom',
    x: -7.2,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#0ea5e9',
    nextTileIds: ['4'],
  },
  {
    id: '4',
    index: 4,
    name: 'Ponto de Entregas & Logística Local',
    shortName: 'LOGÍSTICA DIA',
    category: 'operations',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Distribuição rápida de encomendas e entregas capilares de bairro.',
    side: 'bottom',
    x: -3.6,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#38bdf8',
    nextTileIds: ['5'],
  },
  {
    id: '5',
    index: 5,
    name: 'Mini Mercado & Mercearia de Bairro',
    shortName: 'MINI MERCADO',
    category: 'operations',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Abastecimento rotineiro e produtos alimentícios fundamentais.',
    side: 'bottom',
    x: 0.0,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#38bdf8',
    nextTileIds: ['6'],
  },
  {
    id: '6',
    index: 6,
    name: 'Ponto de Micro-Mobilidade & Recarga',
    shortName: 'MICRO-MOBILIDADE',
    category: 'tech',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Recarga de veículos leves, bicicletas e patinetes para rotinas urbanas.',
    side: 'bottom',
    x: 3.6,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#06b6d4',
    nextTileIds: ['7'],
  },
  {
    id: '7',
    index: 7,
    name: 'Corretora Dia a Dia',
    shortName: 'CORRETORA DIA A DIA',
    category: 'operations',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Mesa de negociações e liquidação de negócios e conveniências essenciais da cidade.',
    side: 'bottom',
    x: 7.2,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#0ea5e9',
    nextTileIds: ['8'],
  },
  {
    id: '8',
    index: 8,
    name: 'Serviços & Reparos Rápidos',
    shortName: 'SERVIÇOS RÁPIDOS',
    category: 'operations',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Oficina de manutenção doméstica, chaveiro e pequenas reformas do dia a dia.',
    side: 'bottom',
    x: 10.8,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#38bdf8',
    nextTileIds: ['9'],
  },
  {
    id: '9',
    index: 9,
    name: 'Boulevard da Rotina Urbana',
    shortName: 'BOULEVARD DIÁRIO',
    category: 'strategy',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Artéria de circulação diária com alta densidade de serviços e fluxo comunitário.',
    side: 'bottom',
    x: 14.4,
    z: 18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#0284c7',
    nextTileIds: ['10'],
  },

  // ==========================================
  // BORDA LESTE (Casas #10 a #19) — Serviços e comércio
  // x = 18.0; z varia de +18.0 a -14.4 com passo de -3.6
  // Casa #10 é Vértice Institucional (Hub Comercial Metropolitano)
  // ==========================================
  {
    id: '10',
    index: 10,
    name: 'Hub Comercial Metropolitano',
    shortName: 'HUB COMERCIAL',
    category: 'corner',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Vértice institucional de articulação comercial, atacado e redes de serviços.',
    side: 'right',
    x: 18.0,
    z: 18.0,
    isCorner: true,
    isFork: false,
    accentColor: '#f59e0b',
    nextTileIds: ['11'],
  },
  {
    id: '11',
    index: 11,
    name: 'Alameda Gastronômica & Restaurantes',
    shortName: 'GASTRONOMIA',
    category: 'operations',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Restaurantes, bistrôs e alta gastronomia com atendimento ao público.',
    side: 'right',
    x: 18.0,
    z: 14.4,
    isCorner: false,
    isFork: false,
    accentColor: '#fb923c',
    nextTileIds: ['12'],
  },
  {
    id: '12',
    index: 12,
    name: 'Galeria Central de Varejo',
    shortName: 'GALERIA VAREJO',
    category: 'operations',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Espaço com lojas multimarcas, vestuário, óticas e conveniências de consumo.',
    side: 'right',
    x: 18.0,
    z: 10.8,
    isCorner: false,
    isFork: false,
    accentColor: '#f59e0b',
    nextTileIds: ['13'],
  },
  {
    id: '13',
    index: 13,
    name: 'Praça dos Panificadores & Cafés',
    shortName: 'PANIFICAÇÃO',
    category: 'operations',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Padarias artesanais, confeitarias e cafeterias tradicionais.',
    side: 'right',
    x: 18.0,
    z: 7.2,
    isCorner: false,
    isFork: false,
    accentColor: '#fbbf24',
    nextTileIds: ['14'],
  },
  {
    id: '14',
    index: 14,
    name: 'Central Atacadista & Distribuição',
    shortName: 'CENTRAL ATACADO',
    category: 'operations',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Armazenamento e abastecimento em larga escala para o comércio da cidade.',
    side: 'right',
    x: 18.0,
    z: 3.6,
    isCorner: false,
    isFork: false,
    accentColor: '#f59e0b',
    nextTileIds: ['15'],
  },
  {
    id: '15',
    index: 15,
    name: 'Pátio de Negócios & Fornecedores',
    shortName: 'PÁTIO NEGÓCIOS',
    category: 'strategy',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Feiras comerciais, rodadas de fornecimento e contratos de representação.',
    side: 'right',
    x: 18.0,
    z: 0.0,
    isCorner: false,
    isFork: false,
    accentColor: '#fbbf24',
    nextTileIds: ['16'],
  },
  {
    id: '16',
    index: 16,
    name: 'Polo de Serviços Especializados',
    shortName: 'POLO SERVIÇOS',
    category: 'strategy',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Escritórios de consultoria técnica, apoio contábil e serviços empresariais.',
    side: 'right',
    x: 18.0,
    z: -3.6,
    isCorner: false,
    isFork: false,
    accentColor: '#fbbf24',
    nextTileIds: ['17'],
  },
  {
    id: '17',
    index: 17,
    name: 'Corretora Comercial Genova',
    shortName: 'CORRETORA COMERCIAL',
    category: 'strategy',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Bolsa de intermediação: transferência de pontos de comércio, alimentação e serviços com deságio de 20%.',
    side: 'right',
    x: 18.0,
    z: -7.2,
    isCorner: false,
    isFork: false,
    accentColor: '#f59e0b',
    nextTileIds: ['18'],
  },
  {
    id: '18',
    index: 18,
    name: 'Alameda de Redes & Franquias',
    shortName: 'FRANQUIAS',
    category: 'strategy',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Estruturação de redes comerciais e expansão de franquias no mercado.',
    side: 'right',
    x: 18.0,
    z: -10.8,
    isCorner: false,
    isFork: false,
    accentColor: '#f472b6',
    nextTileIds: ['19'],
  },
  {
    id: '19',
    index: 19,
    name: 'Centro de E-Commerce & Logística B2C',
    shortName: 'ECOMMERCE B2C',
    category: 'tech',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Plataforma omnichannel integrada com entregas expressas para clientes.',
    side: 'right',
    x: 18.0,
    z: -14.4,
    isCorner: false,
    isFork: false,
    accentColor: '#fb923c',
    nextTileIds: ['20'],
  },

  // ==========================================
  // BORDA NORTE (Casas #20 a #29) — Lazer
  // z = -18.0; x varia de +18.0 a -14.4 com passo de -3.6
  // Casa #20 é Vértice Institucional (Complexo Cultural & Eventos)
  // ==========================================
  {
    id: '20',
    index: 20,
    name: 'Complexo Cultural & Eventos',
    shortName: 'COMPLEXO CULTURAL',
    category: 'corner',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Vértice institucional de espetáculos, convenções e grandes celebrações da cidade.',
    side: 'top',
    x: 18.0,
    z: -18.0,
    isCorner: true,
    isFork: false,
    accentColor: '#8b5cf6',
    nextTileIds: ['21'],
  },
  {
    id: '21',
    index: 21,
    name: 'Cineplex & Arena Audiovisual',
    shortName: 'CINEPLEX',
    category: 'operations',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Salas de cinema com exibição tecnológica e entretenimento imersivo.',
    side: 'top',
    x: 14.4,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#a78bfa',
    nextTileIds: ['22'],
  },
  {
    id: '22',
    index: 22,
    name: 'Centro Esportivo & Fitness Integrado',
    shortName: 'ARENA FITNESS',
    category: 'operations',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Academias completas, treinos funcionais e modalidades esportivas.',
    side: 'top',
    x: 10.8,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#c084fc',
    nextTileIds: ['23'],
  },
  {
    id: '23',
    index: 23,
    name: 'EcoParque Ecológico & Trilhas',
    shortName: 'ECOPARQUE',
    category: 'operations',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Áreas verdes arborizadas, passeios ao ar livre e contato com a natureza.',
    side: 'top',
    x: 7.2,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#34d399',
    nextTileIds: ['24'],
  },
  {
    id: '24',
    index: 24,
    name: 'Pavilhão de Artes & Exposições',
    shortName: 'ARTE & CULTURA',
    category: 'strategy',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Galerias temáticas, exposições temporárias e manifestações artísticas.',
    side: 'top',
    x: 3.6,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#c084fc',
    nextTileIds: ['25'],
  },
  {
    id: '25',
    index: 25,
    name: 'Parque de Diversões & Atrações',
    shortName: 'PARQUE TEMÁTICO',
    category: 'operations',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Montanhas-russas, atrações mecânicas e lazer para todas as idades.',
    side: 'top',
    x: 0.0,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#f472b6',
    nextTileIds: ['26'],
  },
  {
    id: '26',
    index: 26,
    name: 'Arena de Jogos & Entretenimento Digital',
    shortName: 'ARENA GAMES',
    category: 'tech',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Espaço interativo de esportes digitais, jogos eletrônicos e streaming.',
    side: 'top',
    x: -3.6,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#a78bfa',
    nextTileIds: ['27'],
  },
  {
    id: '27',
    index: 27,
    name: 'Corretora de Lazer & Entretenimento',
    shortName: 'CORRETORA LAZER',
    category: 'strategy',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Balcão de ativos do setor de entretenimento, bem-estar e cultura da cidade.',
    side: 'top',
    x: -7.2,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#8b5cf6',
    nextTileIds: ['28'],
  },
  {
    id: '28',
    index: 28,
    name: 'Sambódromo & Arena de Festivais',
    shortName: 'ARENA FESTIVAIS',
    category: 'strategy',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Espaço multiuso para grandes shows abertos e festividades culturais.',
    side: 'top',
    x: -10.8,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#c084fc',
    nextTileIds: ['29'],
  },
  {
    id: '29',
    index: 29,
    name: 'Esplanada Recreativa & Lazer Urbano',
    shortName: 'ESPLANADA LAZER',
    category: 'operations',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Praça aberta para convivência, pista de skate e lazer comunitário.',
    side: 'top',
    x: -14.4,
    z: -18.0,
    isCorner: false,
    isFork: false,
    accentColor: '#a78bfa',
    nextTileIds: ['30'],
  },

  // ==========================================
  // BORDA OESTE (Casas #30 a #39) — Saúde
  // x = -18.0; z varia de -18.0 a +14.4 com passo de +3.6
  // Casa #30 é Vértice Institucional (Vigilância Sanitária & Saúde Pública)
  // Transição #39 -> #0 É O CÔMPUTO OFICIAL DE VOLTA
  // ==========================================
  {
    id: '30',
    index: 30,
    name: 'Hospital Central da GENOVA',
    shortName: 'HOSPITAL CENTRAL',
    category: 'corner',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Vértice institucional de pronto-socorro, internação e recuperação médica da GENOVA.',
    side: 'left',
    x: -18.0,
    z: -18.0,
    isCorner: true,
    isFork: false,
    accentColor: '#10b981',
    nextTileIds: ['31'],
  },
  {
    id: '31',
    index: 31,
    name: 'Polo Farmacêutico & Medicamentos Essenciais',
    shortName: 'FARMÁCIA CENTRAL',
    category: 'operations',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Rede de farmácias, remédios de base e cuidados terapêuticos.',
    side: 'left',
    x: -18.0,
    z: -14.4,
    isCorner: false,
    isFork: false,
    accentColor: '#10b981',
    nextTileIds: ['32'],
  },
  {
    id: '32',
    index: 32,
    name: 'Centro Médico de Especialidades & Clínicas',
    shortName: 'CLÍNICAS MÉDICAS',
    category: 'operations',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Consultas ambulatoriais em múltiplas especialidades e consultas preventivas.',
    side: 'left',
    x: -18.0,
    z: -10.8,
    isCorner: false,
    isFork: false,
    accentColor: '#34d399',
    nextTileIds: ['33'],
  },
  {
    id: '33',
    index: 33,
    name: 'Hospital Central de Alta Complexidade',
    shortName: 'HOSPITAL CENTRAL',
    category: 'operations',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Atendimento hospitalar intensivo, cirurgias e leitos especializados.',
    side: 'left',
    x: -18.0,
    z: -7.2,
    isCorner: false,
    isFork: false,
    accentColor: '#10b981',
    nextTileIds: ['34'],
  },
  {
    id: '34',
    index: 34,
    name: 'Laboratório de Análises & Diagnósticos',
    shortName: 'DIAGNÓSTICOS',
    category: 'tech',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Diagnósticos por imagem, análises laboratoriais e genética preventiva.',
    side: 'left',
    x: -18.0,
    z: -3.6,
    isCorner: false,
    isFork: false,
    accentColor: '#059669',
    nextTileIds: ['35'],
  },
  {
    id: '35',
    index: 35,
    name: 'Centro de Reabilitação & Fisioterapia',
    shortName: 'REABILITAÇÃO',
    category: 'operations',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Recuperação física, terapias integradas e reabilitação funcional.',
    side: 'left',
    x: -18.0,
    z: 0.0,
    isCorner: false,
    isFork: false,
    accentColor: '#34d399',
    nextTileIds: ['36'],
  },
  {
    id: '36',
    index: 36,
    name: 'Hemocentro Metropolitano & Triagem',
    shortName: 'HEMOCENTRO',
    category: 'operations',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Banco de sangue, hemoderivados e triagem emergencial.',
    side: 'left',
    x: -18.0,
    z: 3.6,
    isCorner: false,
    isFork: false,
    accentColor: '#059669',
    nextTileIds: ['37'],
  },
  {
    id: '37',
    index: 37,
    name: 'Centro de Imunização & Saúde Coletiva',
    shortName: 'IMUNIZAÇÃO',
    category: 'governance',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Campanhas de vacinação em massa e controle epidemiológico.',
    side: 'left',
    x: -18.0,
    z: 7.2,
    isCorner: false,
    isFork: false,
    accentColor: '#10b981',
    nextTileIds: ['38'],
  },
  {
    id: '38',
    index: 38,
    name: 'Espaço de Bem-Estar Mental & Terapia',
    shortName: 'BEM-ESTAR MENTAL',
    category: 'operations',
    districtId: 'saude',
    districtName: 'Saúde',
    description: 'Acolhimento psicológico, suporte terapêutico e saúde mental comunitária.',
    side: 'left',
    x: -18.0,
    z: 10.8,
    isCorner: false,
    isFork: false,
    accentColor: '#34d399',
    nextTileIds: ['39'],
  },
  {
    id: '39',
    index: 39,
    name: 'Sede Central de Gestão Integrada',
    shortName: 'SEDE GESTÃO',
    category: 'strategy',
    districtId: 'central',
    districtName: 'Marco Zero',
    description: 'Última casa do circuito principal (#39). Avançar para a Partida contabiliza 1 volta oficial.',
    side: 'left',
    x: -18.0,
    z: 14.4,
    isCorner: false,
    isFork: false,
    accentColor: '#60a5fa',
    nextTileIds: ['0'], // A TRANSIÇÃO OFICIAL QUE INCREMENTA VOLTA NA V1.2.1
  },
];

// Tabuleiro padrão completo de 40 casas
export const BOARD_TILES: BoardTile[] = CLASSIC_BOARD_TILES;

// Circuito principal puro (40 casas com saídas lineares)
export const BASE_MAIN_TILES: BoardTile[] = CLASSIC_BOARD_TILES.slice(0, 40).map((t, idx) => ({
  ...t,
  isFork: false,
  nextTileIds: [String((idx + 1) % 40)],
}));

// Dicionário rápido de busca por ID padrão
export const BOARD_TILES_MAP = new Map<string, BoardTile>(
  CLASSIC_BOARD_TILES.map((tile) => [tile.id, tile])
);

// Obter casa com fallback a partir de um mapa específico ou do mapa global
export function getTileById(id: string, map: Map<string, BoardTile> = BOARD_TILES_MAP): BoardTile {
  return map.get(id) || BOARD_TILES[0];
}

/**
 * Validação formal da topologia do grafo do tabuleiro (G = (V, E))
 * Verifica conectividade, integridade das 40 casas principais, ausência de becos sem saída e ciclo oficial 39 -> 0.
 */
export function validateBoardGraph(tiles: BoardTile[] = BOARD_TILES): {
  valid: boolean;
  errors: string[];
  nodeCount: number;
  edgeCount: number;
} {
  const errors: string[] = [];
  const tileIds = new Set(tiles.map((t) => t.id));
  const tilesMap = new Map<string, BoardTile>(tiles.map((t) => [t.id, t]));
  let edgeCount = 0;

  if (tiles.length < 40) {
    errors.push(`Esperava no mínimo 40 casas no circuito, mas encontrou ${tiles.length}.`);
  }

  // 1. Validar que as 40 casas principais (#0 a #39) existem
  for (let i = 0; i < 40; i++) {
    if (!tileIds.has(String(i))) {
      errors.push(`Casa principal #${i} ausente no grafo.`);
    }
  }

  // 2. Validar grau de saída >= 1 e existência dos nós de destino
  for (const tile of tiles) {
    if (!tile.nextTileIds || tile.nextTileIds.length === 0) {
      errors.push(`Beco sem saída detectado na casa [${tile.id}: ${tile.name}]. Grau de saída = 0.`);
    }

    for (const nextId of tile.nextTileIds) {
      edgeCount++;
      if (!tileIds.has(nextId)) {
        errors.push(`Aresta inválida: Casa [${tile.id}] aponta para nó inexistente [${nextId}].`);
      }
    }

    if (tile.isFork && tile.nextTileIds.length < 2) {
      errors.push(`Casa [${tile.id}] está marcada como bifurcação mas possui menos de 2 saídas.`);
    }
  }

  // 3. Validar que todo nó v alcança o Ponto de Partida ('0')
  for (const tile of tiles) {
    const visited = new Set<string>();
    let canReachStart = false;
    const queue: string[] = [tile.id];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === '0' && visited.size > 0) {
        canReachStart = true;
        break;
      }
      if (!visited.has(current)) {
        visited.add(current);
        const node = tilesMap.get(current);
        if (node) {
          queue.push(...node.nextTileIds);
        }
      }
    }

    if (!canReachStart) {
      errors.push(`Nó [${tile.id}: ${tile.name}] não alcança a Casa de Partida [0].`);
    }
  }

  // 4. Validar que a transição de volta oficial é exatamente 39 -> 0
  const lastMainTile = tilesMap.get('39');
  if (!lastMainTile || !lastMainTile.nextTileIds.includes('0')) {
    errors.push(`A última casa do circuito (#39) deve apontar diretamente para a Casa '0'.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    nodeCount: tiles.length,
    edgeCount,
  };
}
