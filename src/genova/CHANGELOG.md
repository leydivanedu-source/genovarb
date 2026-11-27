# CHANGELOG — PROJETO GENOVA

Todas as alterações notáveis deste projeto serão documentadas neste arquivo.

O formato segue o padrão de versionamento oficial da **GENOVA**:
- `X.0`: Grandes versões evolutivas (ex.: 2.0 reservada para bonecos e personagens 3D).
- `1.X`: Pequenas evoluções funcionais (ex.: 1.1 para expansão do tabuleiro ramificado).
- `X.X.Y`: Atualizações pontuais de correção e estabilidade (ex.: 1.1.1).

## [1.2.3] — 2026-11-03 (10 Questões Exclusivas por Casa sem Repetição — 400 Desafios)

### Adicionado & Aprimorado
- **Banco de 400 Questões Temáticas Customizadas por Casa**:
  - Cada uma das **40 casas do tabuleiro** (Casas 0 a 39) possui agora exatamente **10 questões de desafio exclusivas e personalizadas**, totalizando **400 questões executivas**:
    - **Distrito Tech & Inovação (Casas 0 a 9)**: 100 questões (Ponto de Partida, P&D, IA, Inovação Ágil, DeepTech, Prototipagem, Microsserviços, Academia Tech, Aceleradora, Computação Quântica).
    - **Distrito Mercado & Expansão (Casas 10 a 19)**: 100 questões (Hub de Inovação, Estúdio UX, Fábrica de Software, Dados & BI, Nuvem Global, Inteligência de Mercado, Expansão Internacional, Growth, Branding, E-commerce B2B).
    - **Distrito Finanças Corporativas (Casas 20 a 29)**: 100 questões (Mesa Diretora, Planejamento Estratégico, Centro Financeiro, Tesouraria & Câmbio, M&A, Transformação Digital, Portfólio de Ativos, RI, CVC, Mercado de Capitais).
    - **Distrito Governança & ESG (Casas 30 a 39)**: 100 questões (Auditoria Corporativa, Compliance, Gestão de Riscos, Cibersegurança & SOC, LGPD, Sustentabilidade ESG, Conselho de Administração, Continuidade & Crise, Ouvidoria, Sede Central GENOVA).
- **Motor Anti-Repetição por Casa e por Sessão**:
  - Ao cair em qualquer casa, o sistema consulta as 10 perguntas específicas daquela casa e filtra as perguntas já respondidas pelo grupo durante a partida (`usedChallengeCardIds`).
  - Nenhuma pergunta se repete na mesma casa até que todas as 10 tenham sido apresentadas.
  - No Modo Somente Cartas, o sorteio global também rastreia o histórico para priorizar cartas inéditas durante a sessão.
- **Consequências Balanceadas e Feedback Formativo**:
  - Todas as 400 questões contam com 3 alternativas estruturadas, badges formativos (*Parabéns!*, *Resposta razoável*, *Resposta incorreta ou prejudicial*), pontuações (+100, +50, -50), passos de movimentação e explicações executivas.
- **Suíte de Testes Automatizados**:
  - `validateChallengeCards.ts` e `validateModeAndCards.ts` atualizados e aprovados com 100% de sucesso (13.253 asserções validadas).

---

## [1.1.4.4] — 2026-10-15 (Animação de Salto e Giro 3D dos Dados & Linguagem Acessível)

### Adicionado & Aprimorado
- **Animação Física 3D dos Dados (`Board3D`)**:
  - Salto parabólico de alta impulsão: os dados pulam para o alto (entre 4.2 e 5.3 unidades acima da mesa central da arena).
  - Giros aleatórios multi-eixos únicos: cada lance sorteia direções e velocidades angulares independentes (sentido horário, anti-horário, rotação de mergulho/pitch, rolamento/roll e giros diagonais tridimensionais), garantindo que **nunca girem da mesma forma duas vezes**.
  - Sombras de contato dinâmicas (`PlaneGeometry` + gradiente radial): a sombra sob cada dado se expande e suaviza conforme ele sobe no ar, contraindo-se e escurecendo no momento exato do impacto com a mesa.
  - Pouso e quiques realistas: transição suave por interpolação esférica (SLERP de quatérnions) em direção à face sorteada, seguida de 2 quiques com amortecimento físico até o repouso nivelado sobre a mesa.
  - Sincronização 2D no HUD (`GameHUD` & `index.css`): cards dos dados saltam com perspectiva tridimensional e alternam faces rapidamente em tempo real até a fixação do resultado.
- **Acessibilidade Linguística para Alunos**:
  - Adequação completa do vocabulário em todas as 21 cartas de desafio, modais de regras, tela inicial, bifurcações e mensagens de feedback, tornando as explicações claras e diretas para estudantes com vocabulário em formação, mantendo 100% das regras estratégicas e pontuações do GENOVA.

---

## [1.1.4.3] — 2026-10-14 (Tela de Resultado Pós-Resposta & Placar ao Vivo)

### Adicionado & Aprimorado
- **Tela de Resultado Pós-Resposta (`CardResultModal`)**:
  - Transformação da resolução das cartas corporativas em etapa formativa própria.
  - Exibição de três classificações oficiais baseadas na decisão tomada:
    - *Parabéns!* (decisão recomendada/excelente).
    - *Resposta razoável* (aceitável com pontos de melhoria).
    - *Resposta incorreta ou prejudicial* (risco elevado/penalidade).
  - Feedback formativo detalhado, impacto em pontuação ou deslocamento e consolidação de aprendizado executivo GENOVA.
  - Continuação controlada com botão explícito *Continuar (Passar a Vez)*, prevenindo resoluções repetidas ou acidentais.
- **Placar ao Vivo (`LiveLeaderboard`)**:
  - Componente de pontuação fixado no canto superior direito (abaixo do menu de controles).
  - Exibição em tempo real do ranking com nome, cor, pontuação corporativa acumulada e casa atual de cada jogador.
  - Destaque do jogador da vez e atualização atômica antes da transição de turno.

---

## [1.1.4.2] — 2026-10-13 (Consequências Secretas e Pontuação por Cartas)

### Adicionado & Corrigido
- **Mudança A — Consequências Ocultas no Modo Somente Cartas**:
  - As consequências de deslocamento das alternativas (número de casas a avançar, recuar ou permanecer) permanecem **estritamente ocultas** antes da confirmação da decisão pelo jogador.
  - Remoção de qualquer indicador prévio: quantidades numéricas, sinais (+/-), badges coloridos, ícones de direção ou rótulos de recomendação estratégica nas opções de resposta.
  - Fluxo em duas etapas: o jogador avalia o contexto executivo e seleciona sua alternativa; ao confirmar, a consequência exata e o feedback analítico são revelados, acionando a movimentação do peão pelas arestas do grafo do tabuleiro 3D.
  - Preservação do tabuleiro 3D, jogadores, peões e regras de ramificação e voltas (#59 → #0) sem utilização de dados neste modo.
- **Mudança B — Pontuação Secreta por Cartas no Modo Tabuleiro + Cartas**:
  - No Modo Tabuleiro + Cartas, as cartas passam a conceder consequências de **pontuação corporativa** (+50 a +150 pontos para decisões recomendadas/estratégicas, 0 pontos para neutras/estudos, -50 a -100 pontos para decisões de risco elevado ou penalidades).
  - A movimentação física dos peões permanece 100% independente, determinada exclusivamente pelos dois dados, sem alteração de casas pela resolução da carta.
  - As consequências de pontuação também permanecem ocultas até a confirmação da decisão pelo jogador, sendo reveladas no feedback e creditadas no placar do jogador (exibido no HUD, histórico e lista de participantes).
- **Manual de Regras & Distribuição Estatística Geral**:
  - Inclusão no menu de regras da distribuição estatística geral das 70 alternativas do catálogo de 21 cartas (40,0% avanço/pontuação positiva, 17,1% permanência/pontuação neutra, 42,9% recuo/penalidade), sem expor gabaritos de cartas individuais.
  - Validação completa de tipos TypeScript (`scorePoints`, `movementSteps`) em todas as opções e resultados de facilitação.

---

## [1.1.4.1] — 2026-10-13 (Correção Pontual do Modo Somente Cartas)

### Corrigido & Aprimorado
- **Tabuleiro 3D Sempre Visível no Modo Somente Cartas**:
  - O tabuleiro tridimensional de 60 casas, geometrias, iluminação, peões e ramificações procedurais agora permanece visível durante toda a partida no Modo Somente Cartas.
  - Reutilização integral da cena Three.js existente, eliminando a tela isolada sem peões e sem duplicar a lógica de geração topológica.
  - Interface da carta adaptada com botão de minimização ("Ver Tabuleiro 3D") e banner flutuante para que os jogadores possam inspecionar posições e distritos em qualquer tamanho de tela sem perder seu progresso.
- **Movimentação Determinada pelas Consequências das Cartas**:
  - O Modo Somente Cartas opera sem dados: o fluxo de cada turno identifica o jogador da vez, apresenta o desafio corporativo e calcula o deslocamento do peão a partir da decisão tomada.
  - Cada alternativa de múltipla escolha e cada opção de consenso em debate aberto possui consequência de deslocamento tipada e explícita: avanço (+1 a +3 casas), recuo (-1 a -2 casas) ou permanência (0 casas), acompanhada de feedback analítico imediato.
  - Consequências balanceadas e contextualizadas nas 21 cartas e 7 pilares estratégicos da GENOVA, sem aleatoriedade não declarada.
- **Percurso Passo a Passo e Navegação no Grafo**:
  - O peão percorre as casas passo a passo (420ms por salto) pelas arestas direcionadas existentes, sem teleporte arbitrário.
  - Respeita bifurcações procedurais caso a rota de avanço atravesse uma bifurcação, exibindo o modal de escolha de ramificação.
  - Navegação de recuo suportada através de conexões estruturadas no circuito perimetral e nas ramificações.
  - Regra obrigatória de volta mantida com rigor: cômputo de voltas oficiais exclusivamente na transição `#59 → #0`.
  - Bloqueio estrito de re-renderização e cliques múltiplos durante as animações de movimento.
- **Preservação Integral do Modo Tabuleiro + Cartas**:
  - Modo Tabuleiro + Cartas preservado sem alterações: rolagem de dados exclusiva, movimentação tradicional e ativação de cartas de desafios no pouso em casas associadas.

---

## [1.1.4.0] — 2026-10-11 (Sistema de Cartas de Desafios e Dois Modos de Jogo)

### Adicionado & Aprimorado
- **Dois Modos de Jogo Selecionáveis na Tela Inicial**:
  - **Modo A — Tabuleiro + Cartas**:
    - Os jogadores movimentam seus peões tridimensionais pelo tabuleiro perimetral de 60 casas e ramificações.
    - Casas associadas a desafios ativam cartas no pouso do peão, pausando o avanço do turno até que a decisão executiva seja confirmada.
    - Preserva a movimentação passo a passo, a escolha de bifurcações e a contagem de voltas oficial na transição `#59 → #0`.
  - **Modo B — Somente Cartas**:
    - Modo ágil centrado na tomada de decisão estratégica e debate entre jogadores, sem exigência de tabuleiro ou dados.
    - Fluxo de turnos sequencial com sorteio de desafios executivos, feedbacks formativos e histórico completo de respostas.
- **Banco de Cartas de Desafios Corporativos (7 Pilares Estratégicos)**:
  - Criação de 21 desafios empresariais balanceados para estudantes e executivos:
    1. *Inovação & Tecnologia*: Adoção de IA generativa, modernização de legados (Strangler Pattern) e DeepTech.
    2. *Empreendedorismo*: Validação de MVP, métricas de retenção, pivotagem e mitigação de rupturas de suprimentos.
    3. *Estratégia Empresarial*: Expansão internacional, M&A de concorrentes e diferenciação por ecossistemas.
    4. *Gestão de Empresas*: Transição para agilidade, retenção de talentos-chave e reestruturação operacional.
    5. *Investimentos & Riscos*: Alocação de capital e CAPEX, hedge cambial em fluxos dolarizados e estresse de caixa.
    6. *Negociação & Parcerias*: Exclusividade em distribuição, conflito omnichannel e joint ventures de P&D.
    7. *Ética & Governança ESG*: Vazamento de dados e conformidade LGPD, greenwashing e auditoria independente.
- **Dois Formatos de Interação Pedagógica**:
  - **Múltipla Escolha**: Dilemas práticos com alternativas e análise corporativa revelando a decisão recomendada e aprendizados executivos da GENOVA.
  - **Debate Aberto**: Questões reflexivas para discussão na mesa com síntese do grupo e consolidação executiva.
- **Associação Clara e Centralizada Entre Casas e Cartas**:
  - Mapeamento explícito via `associatedTileIds`, abrangendo casas principais de distritos temáticos e ramificações.
  - Casas de partida (`#0`) mantidas livres de cartas; casas especiais conservam sua identidade corporativa.
  - Ativação idempotente: cada pouso válido ativa a carta uma única vez, sem duplicatas por renderização do React.
- **Interface e Experiência do Usuário (HUD & 3D)**:
  - Novo componente `ChallengeCardModal` com tema por cores de pilar, responsivo para dispositivos móveis e desktops.
  - Novo componente `CardsOnlyGame` para o Modo B com trilha de participantes, histórico e controles rápidos.
  - Indicador visual `DESAFIO CASE 🃏` nas texturas 3D das casas do tabuleiro que possuem cartas associadas.
  - Histórico de partidas unificado registrando lançamentos de dados e deliberações de cartas.

---

## [1.1.3.2] — 2026-10-11 (Controle de Bifurcações e Correção da Geração Procedural)

### Adicionado & Aprimorado
- **Seleção Configurável de Bifurcações na Tela Inicial**:
  - Adicionado seletor intuitivo e responsivo com opções de **0 a 8 bifurcações** na tela inicial de configuração da partida.
  - Padrão inicial definido em **4 bifurcações**.
  - A opção `0` desativa integralmente as ramificações, operando no circuito clássico puro de 60 casas principais.
  - As opções `1 a 8` geram exatamente a quantidade solicitada de bifurcações válidas, respeitando todas as regras estruturais e topológicas.
  - Em caso de falha após 35 tentativas controladas, o sistema informa com transparência que a geração não foi concluída e oferece a opção de iniciar com o tabuleiro clássico de 60 casas (0 bifurcações) ou tentar novamente, sem mascarar o resultado com quantidade inferior.
- **Novos Limites Estritos de Ramificação**:
  - Exatamente **60 casas principais**, numeradas de `#0` a `#59`.
  - Teto máximo de **8 bifurcações** por tabuleiro.
  - Limite individual de **1 a 7 casas alternativas** por ramificação (não cumulativo).
  - Preservação integral das quatro casas especiais de canto: `#0 Partida`, `#15 Hub de Inovação`, `#30 Mesa Diretora Executiva` e `#45 Auditoria Corporativa`.
- **Correção da Distribuição Topológica (Separação entre Ramificações)**:
  - Eliminação do padrão indesejado onde a reconexão de uma ramificação provocava imediatamente outra bifurcação (`Ramificação A → reconexão → entrada de Ramificação B`).
  - Estabelecido buffer mínimo de reconexão: $O_{i+1} \ge C_i + 2$, garantindo pelo menos uma casa principal puramente linear entre o ponto de reconexão de uma ramificação e a entrada da próxima.
  - Distância mínima entre entradas consecutivas fixada em $O_{i+1} - O_i \ge 4$.
  - Distância mínima entre reconexões consecutivas fixada em $C_{i+1} - C_i \ge 3$.
  - Proibição estrita de confluência coincidindo com entrada ($C_A \ne O_B$).
- **Equilíbrio Matemático de Atalhos (Transições Efetivas de Arestas)**:
  - Comparação explícita entre arestas do circuito principal ($E_{\text{main}} = C_i - O_i$) e arestas da rota alternativa ($E_{\text{alt}} = \text{tileCount} + 1$).
  - Regra de não-penalização: $E_{\text{main}} \ge E_{\text{alt}}$ (nenhuma ramificação atrasa o jogador em relação ao circuito principal).
  - Vantagem limitada proporcionalmente à quantidade de casas alternativas:
    - 1 casa ($E_{\text{alt}} = 2$): span 2 a 4 arestas (vantagem de 0 a 2 passos).
    - 2 casas ($E_{\text{alt}} = 3$): span 3 a 5 arestas (vantagem de 0 a 2 passos).
    - 3 casas ($E_{\text{alt}} = 4$): span 4 a 6 arestas (vantagem de 0 a 2 passos).
    - 4 casas ($E_{\text{alt}} = 5$): span 5 a 8 arestas (vantagem de 0 a 3 passos).
    - 5 casas ($E_{\text{alt}} = 6$): span 6 a 10 arestas (vantagem de 0 a 4 passos).
    - 6 casas ($E_{\text{alt}} = 7$): span 7 a 11 arestas (vantagem de 0 a 4 passos).
    - 7 casas ($E_{\text{alt}} = 8$): span 8 a 13 arestas (vantagem de 0 a 5 passos).
- **Preservação das Regras e Grafo**:
  - Contagem de voltas exclusiva, estrita e idempotente na transição física `Casa #59 → Casa #0`.
  - Zero becos sem saída, zero loops isolados e BFS garantindo alcance de todos os nós à Casa `#0`.
  - Reinício de partida preserva integralmente a topologia e quantidade de bifurcações ativas.

---

## [1.1.3.1] — 2026-10-10 (Atualização Corretiva: Visibilidade 3D e Coerência de Ramificações)

### Corrigido & Otimizado
- **Problema 1 — Eliminação da Aparência de Neblina (Visibilidade 3D)**:
  - Investigação da cena Three.js identificou a presença de `scene.fog = new THREE.FogExp2(0x020617, 0.012)`.
  - Como a câmera orbita em raio 64 a 85 para abranger as 60 casas (span 36x36), a função exponencial de fog projetava um véu difuso esbranquiçado sobre as casas periféricas e do pátio interno.
  - O fog foi completamente removido da cena, restabelecendo a nitidez absoluta do canvas de cada casa, dos números `#0` a `#59` e dos identificadores das ramificações.
  - A iluminação ambiente foi elevada de `0.85` para `1.15` (+35%) e a luz direcional com sombras suaves de `1.25` para `1.45` (+16%).
  - As fitas conectoras de piso no pátio interno receberam realce emissivo e maior presença visual, mantendo a estética corporativa e tecnológica da GENOVA.
- **Problema 2 — Coerência Geométrica e Saltos Proporcionais nas Ramificações**:
  - Investigação do algoritmo procedural em `boardGenerator.ts` identificou que o span de confluência era sorteado de forma independente da quantidade de casas da ramificação (`tileCount`).
  - Implementado acoplamento de proporcionalidade:
    - Ramificações de **1 casa alternativa** conectam a pontos com avanço controlado no circuito (2 a 4 casas), garantindo atalhos rápidos e equilibrados.
    - Ramificações de **2 a 4 casas** conectam a spans de 4 a 8 casas.
    - Ramificações de **5 a 8 casas** conectam a spans de 6 a 12 casas.
    - Ramificações longas de **9 a 16 casas** realizam travessias amplas (10 a 18 casas) pelo pátio interno.
  - A deflexão radial das curvas de Bezier foi escalonada proporcionalmente, eliminando deformações e curvaturas excessivas em rotas curtas.
  - Preservados todos os limites estritos da v1.1.3: exatamente 60 casas principais, de 0 a 10 bifurcações, de 1 a 16 casas alternativas por ramificação e validação formal de conectividade ao nó `#0`.

---

## [1.1.3] — 2026-10-09 (Fase Anterior: Sistema de Ramificações Aleatórias e Configuráveis)

### Adicionado & Evoluído
- **Gerador Procedural Automático de Ramificações (`boardGenerator.ts`)**:
  - Geração procedural determinística a cada nova partida baseada em PRNG (`Mulberry32`) com suporte a sementes reproduzíveis.
  - Intervalo rigoroso de **0 a 10 bifurcações** por tabuleiro, sem exigir mínimo arbitrário.
  - Limite individual de **1 a 16 casas alternativas exclusivas** por ramificação, respeitando identidades temáticas corporativas e IDs únicos (`BR1_1`, `BR1_2`...).
  - Traçado geométrico curvado suave (curvas de Bezier) no pátio interno com recuo de segurança radial ($\ge 2.5$ unidades do perímetro e $\ge 2.15$ entre quaisquer casas).
  - Elevação 3D ($y = 0.15$ a $0.45$) para viadutos e passarelas corporativas em travessias longas.
- **Validação Formal Estrita da Topologia e Geometria**:
  - Validação individual de entrada, saída, grau de saída $\ge 1$, e confluência obrigatória no circuito principal.
  - Algoritmo BFS garantindo que todo nó do grafo alcança a Casa de Partida `#0` (ausência total de becos sem saída ou loops isolados).
  - Rejeição e novas tentativas para quaisquer configurações com colisão ou sobreposição geométrica.
  - **Fallback Seguro**: Ativação automática do tabuleiro clássico v1.1.2 (68 casas) se a geração procedural não atingir validação perfeita.
- **Preservação Integral da Mecânica e Regras**:
  - Circuito principal com exatamente 60 casas (#0 a #59) preservado.
  - Contagem de voltas exclusiva, estrita e idempotente na transição física `Casa #59 → Casa #0`.
  - Imutabilidade do mapa durante a partida: o reinício rápido preserva exatamente o tabuleiro ativo, enquanto uma nova partida pelo Setup sorteia uma nova configuração.
- **Cena 3D e Interface Adaptativa**:
  - Conectores luminosos de chão gerados dinamicamente para todas as transições das ramificações.
  - Interface da tela inicial e HUD atualizados para refletir a v1.1.3 sem poluição de controles desnecessários.

---

## [1.1.2] — 2026-10-09 (Expansão do Circuito Principal para 60 Casas)

### Adicionado & Evoluído
- **Expansão do Circuito Principal para 60 Casas (#0 a #59)**:
  - Perímetro expandido para 60 casas distribuídas simetricamente nas 4 bordas (15 casas por lado).
  - Espaçamento uniforme de 2.4 unidades entre todas as casas consecutivas ao longo do perímetro de span ±18.0 unidades.
  - Zero sobreposição, zero compressão e legibilidade preservada em computadores e celulares.
- **4 Cantos Estratégicos Reconhecíveis**:
  - Casa `#0`: *Ponto de Partida* (Marco Zero) — Início e fechamento oficial das voltas.
  - Casa `#15`: *Hub de Inovação* — Bifurcação 1 para o Bypass Tecnológico.
  - Casa `#30`: *Mesa Diretora Executiva* — Bifurcação 2 para a Ponte Estratégica.
  - Casa `#45`: *Auditoria Corporativa* — Borda de Governança e Riscos.
- **Total de 68 Casas em Grafo Direcionado com Ciclos**:
  - 60 casas no circuito principal + 3 no Bypass Tecnológico (`BT1` a `BT3`) + 5 na Ponte Estratégica (`BP1` a `BP5`).
  - Bifurcação 1 na Casa `#15`: rota alternativa pelo pátio interno confluindo na Casa `#19` (ambas as opções com 4 transições equivalentes).
  - Bifurcação 2 na Casa `#30`: passarela diagonal elevada cruzando até a Casa `#50` (*Sustentabilidade ESG*) em 6 transições.
- **Cômputo Rigoroso e Exclusivo de Voltas**:
  - Contabilização restrita e idempotente à transição direcionada `Casa #59 (Sede Central GENOVA) → Casa #0 (Ponto de Partida)`.
  - Nenhuma rota alternativa pontua voltas indevidas.
- **Geometria 3D, Câmera e Responsividade**:
  - Placa de base estendida para 44x44 e arena central ampliada para 31.5x31.5.
  - Enquadramento automático responsivo calibrado com raio base 64 para visualização completa de todas as 68 casas em qualquer orientação e dispositivo.
  - Pistas luminosas, dados centrais 3D e peões proporcionais com rotação livre e zoom preservados.

---

## [1.1.1] — 2026-10-09 (Correção do Espaçamento Geométrico das Ramificações)

### Corrigido & Otimizado
- **Afastamento Visual do Bypass Tecnológico**:
  - Casas `BT1`, `BT2` e `BT3` deslocadas para `x = 5.2` a `5.6` no interior do pátio (afastamento de mais de 2.1 unidades de vão livre em relação às casas `#7`, `#8` e `#9` do anel principal).
  - Geometria da entrada (`BT1` em `x: 5.6, z: 5.8`) e saída (`BT3` em `x: 5.6, z: -1.8`) anguladas suavemente em direção às casas `#6` e `#10`.
  - Pista conectora luminosa do chão realinhada perfeitamente sob as novas coordenadas.
- **Reposicionamento Espaçoso da Ponte Estratégica**:
  - Casas `BP1` a `BP5` traçadas em travessia diagonal central arrojada, cruzando o pátio com folga superior a 4.0 unidades das casas da borda norte (`#13` a `#17`) e oeste (`#19`).
  - Elevação vertical escalonada no eixo Y (até `y = 0.38` no topo da passarela central `BP3`), conferindo aparência tridimensional de viaduto/ponte expressa corporativa.
  - Placa do logo central deslocada levemente para o quadrante sul (`z = 3.6`) para desobstruir integralmente o vão de passagem da ponte.
- **Diferenciação Visual e Proporcional das Casas**:
  - Casas alternativas redimensionadas para `2.3 x 2.3` (contra `3.0 x 3.0` do anel principal), tornando imediata a distinção visual entre rotas primárias e secundárias.
  - Raio de dispersão de múltiplos peões nas ramificações ajustado para `0.48`, mantendo os marcadores perfeitamente contidos no perímetro da casa.
- **Preservação de Todas as Regras e Mecânicas da v1.1**:
  - Topologia do grafo com 32 nós inalterada, conexões e adjacências preservadas.
  - Comportamento de bifurcações (Cenários 1 e 2) e cômputo estrito de voltas na transição `23 → 0` 100% íntegros.

---

## [1.1.0] — 2026-10-09 (Tabuleiro Ramificado e Decisões Estratégicas)

### Adicionado & Evoluído
- **Expansão para 32 Casas em Grafo Direcionado com Ciclos**:
  - Tabuleiro ampliado de 24 para **32 casas**, preservando o anel principal e introduzindo 2 caminhos estratégicos no pátio interno.
  - Modelagem em grafo direcionado ($G = (V, E)$ com $|V| = 32$) com arestas de saída explícitas (`nextTileIds`).
  - Verificação estática algorítmica de integridade (`validateBoardGraph`), comprovando zero becos sem saída ($\text{grau}_{\text{saída}} \ge 1$) e 100% de conectividade até o Ponto de Partida.
- **Bypass Tecnológico (Ramificação 1 — 3 casas: BT1, BT2, BT3)**:
  - Origem na Casa `#6` (*Hub de Inovação*) e confluência na Casa `#10` (*Nuvem Corporativa*).
  - Trajeto paralelo com distância equivalente ao anel externo (**4 transições** em ambos os caminhos).
- **Ponte Estratégica (Ramificação 2 — 5 casas: BP1 a BP5)**:
  - Origem na Casa `#12` (*Mesa Diretora*) e confluência na Casa `#20` (*Sustentabilidade ESG*).
  - Atalho competitivo diagonal através do pátio interno com **6 transições** vs. **8 transições** na rota externa (economia de 2 passos).
- **Mecânica Determinística de Bifurcações**:
  - **Cenário 1 (Chegada em trânsito com passos restantes)**: O peão pausa imediatamente na bifurcação, o modal de decisão exibe as opções de trajeto com detalhes e o peão retoma os passos restantes na rota escolhida.
  - **Cenário 2 (Início de turno sobre a bifurcação)**: O jogador rola os dados primeiro (ex.: tira 5) e a escolha da rota é solicitada logo antes de iniciar o primeiro passo.
  - **Término exato na bifurcação**: Se o peão parar com 0 passos na bifurcação, o turno termina normalmente e a decisão fica para o início da rodada seguinte.
- **Contagem Estrita e Idempotente de Voltas**:
  - Contabilização restrita e exclusiva à transição oficial `Casa #23 (Sede Central) → Casa #0 (Partida)`.
  - Nenhuma rota alternativa gera voltas indevidas, pois todas confluem de volta ao anel bem antes da casa #23.
- **Cena 3D e Elementos Visuais**:
  - Pistas conectoras luminosas nos atalhos do pátio interno.
  - Distritos temáticos visualmente identificáveis: *Inovação*, *Mercado*, *Finanças*, *Governança* e *Marco Zero*.
  - Logo central atualizado para *VERSÃO 1.1 · TABULEIRO RAMIFICADO*.
  - Regra anti-bonecos 3D mantida estritamente: peões continuam sendo cilindros/fichas geométricas de alta fidelidade.

---

## [1.0.1] — 2026-10-09 (Atualização Corretiva da Versão 1.0)

### Corrigido & Otimizado
- **Enquadramento Adaptativo do Tabuleiro 3D**:
  - Ajuste dinâmico da distância da câmera (`getResponsiveRadius`) de acordo com a proporção de tela (*aspect ratio*).
  - Em telas de celulares Android e tablets (orientação retrato/vertical), a distância da câmera é expandida automaticamente para que todas as **24 casas** permaneçam visíveis sem nenhum corte lateral ou vertical.
  - Alinhamento de mira (*lookAt*) compensado para posicionar o tabuleiro perfeitamente acima da barra de controle inferior.
  - Preservação total dos controles orbitais manuais (toque, arraste de 1 dedo para rotação e pinça de 2 dedos para zoom).
  - Modos de câmera pré-configurados (*3D Isométrica*, *Topo / Superior* e *Foco no Peão*) recalculados dinamicamente para qualquer resolução.
- **Redimensionamento da Interface (HUD)**:
  - Painel inferior e botão "Lançar Dados" reestruturados com perfil compacto e moderno.
  - Em smartphones, a altura do painel foi reduzida em mais de 50%, liberando ampla área útil para visualização do tabuleiro 3D.
  - Exibição inline e limpa dos dados 2d6, vez do jogador e casa atual.
- **Calibração do Ritmo de Movimentação**:
  - Velocidade de movimentação reduzida moderadamente de 240ms para **420ms por casa**.
  - Adicionada interpolação parabólica suave em arco 3D (`hop`) com elevação no eixo Y, tornando cada pulo perfeitamente legível e agradável aos olhos.
  - Mantida com exatidão a contagem de casas, contagem de voltas ao cruzar a Partida (#0) e a alternância segura de turnos.
  - Trava atômica de ações preservada, impedindo novos lançamentos até que o peão conclua totalmente a movimentação e aterrisse na casa de destino.

---

## [1.0.0] — 2026-10-09 (Protótipo Inicial)

### Adicionado
- **Tela Inicial Completa**:
  - Título e identidade visual do **GENOVA CASE**.
  - Seleção dinâmica de 2 a 4 jogadores locais no mesmo dispositivo.
  - Customização de nomes e paleta exclusiva de cores para cada jogador.
  - Indicador claro de versão: `Versão 1.0`.
  - Botão de início rápido "Nova Partida".
- **Tabuleiro 3D (Three.js)**:
  - Percurso fechado em formato retangular/quadrado com 24 casas tridimensionais temáticas.
  - Casa `#0` identificada como *Ponto de Partida* com iluminação e destaque verde.
  - Casas de quina com geometria destacada (Ponto de Partida, Hub de Inovação, Mesa Diretora, Auditoria Corporativa).
  - Texturas procedurais geradas em canvas com alta legibilidade (nome, categoria, número da casa).
  - Controle de câmera orbital suave (rotação por arrasto de mouse/toque, zoom por scroll/pinça).
  - Presets de câmera instantâneos: *Perspectiva 3D (Isométrica)*, *Visão Superior (Topo)* e *Foco no Peão Ativo*.
- **Peões Geométricos (Fichas 3D)**:
  - Representação estrita por formas geométricas elegantes (cilindros com borda cromada, disco de cor exclusiva, gema indicadora e anel de brilho/halo no chão).
  - **Zero personagens humanoides ou bonecos 3D**, respeitando a reserva da versão 2.0.
  - Algoritmo de deslocamento radial: múltiplos peões na mesma casa são dispostos ordenadamente em círculo sem sobreposição ou sumiço.
  - Animação de pulo parabólico (*hop*) casa por casa durante o deslocamento.
- **Sistema de Dados (2d6)**:
  - Lançamento de dois dados de 6 faces com soma aleatória garantida entre 2 e 12.
  - Dados tridimensionais no centro do tabuleiro com rolagem física e orientação para a face sorteada.
  - Display digital sincronizado no HUD com visualização de cada dado e da soma total.
- **Mecânica de Turnos e Regras**:
  - Alternância automática e sequencial de turnos entre os jogadores.
  - Trava de estado contra cliques repetidos ou duplicação de jogadas durante a rolagem e o deslocamento.
  - Contagem de voltas completadas ao ultrapassar o *Ponto de Partida*.
  - Histórico de jogadas detalhado com registro de lançamentos, casas alcançadas e horário.
- **Efeitos Sonoros Táteis (Web Audio API)**:
  - Síntese de áudio procedural sem dependências de arquivos externos (chacoalhar de dados, impacto, passos do peão, aterrissagem e som de conclusão de volta).
  - Botão de alternância mudo/ativo no HUD.
- **Encerramento e Reinício Voluntário**:
  - Modal de confirmação para reiniciar a partida com as mesmas configurações ou retornar à tela inicial para nova configuração de jogadores.
  - Limpeza total do estado residual (posições, voltas, turnos e histórico).

---

## [Planejamento Futuro — Não Implementado na v1.0]

### [1.1.0] — Pequena Evolução (Futuro)
- Saldo financeiro inicial e acúmulo de capital.
- Recompensas monetárias ao passar pelo Ponto de Partida.

### [1.2.0] — Pequena Evolução (Futuro)
- Casas especiais de ação e eventos.
- Aquisição e gestão de propriedades corporativas GENOVA.

### [2.0.0] — Grande Salto Evolutivo (Futuro)
- Bonecos e personagens 3D humanoides.
- Personalização de avatares tridimensionais.
- Cenários urbanos expandidos.
