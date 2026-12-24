export default {
  description:
    'A carteira principal abre por padrão; a ativa é a que aparece agora na visão geral e nos ativos',
  newPortfolio: 'Nova carteira',
  arrange: 'Organizar',
  consolidatedView: 'Visão consolidada',
  listTitle: 'Suas carteiras',
  loadFailed: 'Não foi possível carregar suas carteiras',
  loading: 'Carregando suas carteiras',
  emptyTitle: 'Nenhuma carteira ainda',
  empty:
    'Crie uma para adicionar ativos, registrar transações e acompanhar o valor na moeda dela.',
  createFirst: 'Criar uma carteira',
  emptyPage: 'Nenhuma carteira na página {page, number}',
  goToPage: 'Ir para a página {page, number}',
  active: 'Ativa',
  main: 'Principal',
  makeMain: 'Tornar principal',
  actions: 'Ações',
  actionsFor: 'Ações de {name}',
  baseCurrency: 'Moeda-base {currency}',
  use: 'Usar',
  useNamed: 'Usar {name}',
  activeHint: 'Em uso na visão geral e nos ativos',
  settingsSummary: 'Configurações de {name}',
  portfolioSettings: 'Configurações da carteira',
  portfolioSettingsFor: 'Abrir as configurações de {name}',
  closedHidden: 'Encerradas ocultas',
  outsideConsolidation: 'Fora da consolidação',
  soleNote:
    'Uma conta mantém pelo menos uma carteira, por isso a única não pode ser excluída.',
  pages: 'Páginas de carteiras',
  activated: '{name} agora é a carteira ativa',
  storageBlocked:
    'Seu navegador bloqueou o salvamento da carteira ativa. Permita os dados do site para este app e tente novamente.',
  deletion: {
    title: 'Excluir {name}?',
    description:
      'Todos os ativos e transações de {name} são excluídos junto com ela.',
    permanent: 'Esta ação é permanente e não pode ser desfeita.',
    mainSuccessor: '{name} passa a ser a sua carteira principal.',
    mainSuccessorShown:
      '{name} passa a ser a sua carteira principal, e o app a mostra em seguida.',
    activeFallback: 'Depois, o app mostra a sua carteira principal, {name}.',
    activeFallbackUnlisted: 'Depois, o app mostra a sua carteira principal.',
    confirm: 'Excluir carteira',
    failed: 'Não foi possível excluir a carteira'
  },
  form: {
    editTitle: 'Configurações de {name}',
    newTitle: 'Nova carteira',
    description:
      'Defina como a carteira se apresenta, em que moeda é avaliada e como aparece nas listas e nos totais.',
    sections: {
      identity: 'Identidade',
      valuation: 'Avaliação',
      preferences: 'Preferências'
    },
    name: 'Nome',
    descriptionLabel: 'Descrição',
    descriptionPlaceholder: 'Ex.: aposentadoria, reserva, estudos dos filhos',
    descriptionHint:
      'Aparece no cartão da carteira e no seletor de carteiras. Até {max, number} caracteres.',
    descriptionCount: '{count, number}/{max, number}',
    color: 'Cor',
    colorHint:
      'Selecionada: {color}. Marca a carteira na lista e na visão consolidada.',
    baseCurrency: 'Moeda-base',
    baseCurrencyLockedHint:
      'As posições e transações são avaliadas nesta moeda. Ela só pode mudar enquanto a carteira não tiver transações.',
    benchmark: 'Comparação padrão',
    benchmarkHint:
      'O gráfico de desempenho da carteira e dos ativos dela compara com este índice enquanto você não escolher outro.',
    isMain: 'Carteira principal',
    isMainHint:
      'Abre por padrão e vem primeiro em todas as listas. Só uma carteira é a principal.',
    isMainLocked:
      'Esta é a sua carteira principal. Para mudar, torne outra carteira a principal.',
    hideClosedPositions: 'Ocultar posições encerradas',
    hideClosedPositionsHint:
      'Ativos vendidos por completo saem da lista de ativos e da visão geral. Eles continuam no histórico e nos cálculos, e você pode exibi-los quando quiser.',
    includeInConsolidated: 'Incluir na visão consolidada',
    includeInConsolidatedHint:
      'Desligado, a carteira fica fora da visão consolidada e do patrimônio líquido. Os dados dela não mudam.',
    create: 'Criar carteira'
  },
  colors: {
    none: 'Sem cor',
    orange: 'Laranja',
    sky: 'Azul-céu',
    emerald: 'Esmeralda',
    violet: 'Violeta',
    amber: 'Âmbar',
    rose: 'Rosa',
    teal: 'Verde-azulado',
    indigo: 'Índigo',
    lime: 'Verde-limão',
    fuchsia: 'Fúcsia'
  },
  snapshot: {
    profitLoss: 'Resultado',
    dayChange: 'Hoje',
    openPositions: 'Posições',
    openPositionsCount: '{count, number}'
  },
  exclusion: {
    note: '{count, plural, one {A carteira {names} fica fora desta soma pelas configurações dela.} other {As carteiras {names} ficam fora desta soma pelas configurações de cada uma.}} <link>Ver carteiras</link>',
    allExcludedTitle: 'Nenhuma carteira na consolidação',
    allExcluded:
      'Todas as suas carteiras estão configuradas para ficar fora da visão consolidada e do patrimônio. Inclua ao menos uma nas configurações dela.',
    openPortfolios: 'Ir para carteiras'
  },
  totalValue: {
    label: 'Valor total',
    loadFailed: 'Não foi possível carregar',
    retry: 'Tentar carregar novamente o valor de {name}',
    noHoldings: 'Sem posições',
    marketDataUnavailable: 'Cotações indisponíveis',
    degraded: 'Cotações desatualizadas ou em fallback'
  },
  order: {
    title: 'Organizar carteiras',
    description:
      'Defina a ordem das carteiras nesta lista, no seletor, na visão consolidada e no patrimônio.',
    listLabel: 'Ordem das carteiras',
    up: 'Subir',
    down: 'Descer',
    moveUp: 'Subir {name}',
    moveDown: 'Descer {name}',
    moved: '{name} está na posição {position, number} de {total, number}',
    mainPinned:
      'A carteira principal fica sempre em primeiro. Para trocá-la, torne outra carteira principal.',
    save: 'Salvar ordem',
    saveFailed: 'Não foi possível salvar a ordem',
    changed:
      'Suas carteiras mudaram enquanto você as organizava. Confira a ordem atual e salve de novo.'
  },
  notifications: {
    created: 'Carteira criada',
    updated: 'Carteira atualizada',
    deleted: 'Carteira excluída',
    preferenceFailed:
      'Não foi possível salvar a preferência, então ela voltou ao que era',
    madeMain: '{name} agora é a sua carteira principal',
    makeMainFailed: 'Não foi possível tornar a carteira principal',
    newMain: '{name} agora é a sua carteira principal.',
    orderSaved: 'Ordem das carteiras salva'
  }
} as const;
