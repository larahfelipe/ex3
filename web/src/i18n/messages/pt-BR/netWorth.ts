export default {
  title: 'Patrimônio líquido',
  description:
    'Combine todas as suas carteiras de investimento e desconte os compromissos financeiros em aberto em uma única moeda.',
  currencyLabel: 'Moeda de exibição',
  refresh: 'Atualizar',
  loading: 'Carregando patrimônio líquido',
  loadFailed: 'Não foi possível carregar o patrimônio líquido',
  incompleteWarning:
    'O total pode estar incompleto: {missingQuotes, plural, =0 {sem cotações ausentes} one {# cotação ou câmbio ausente} other {# cotações ou câmbios ausentes}} e {unpricedLiabilities, plural, =0 {nenhum passivo sem conversão} one {# passivo sem câmbio} other {# passivos sem câmbio}}.',
  unpricedCurrenciesNote: 'Sem câmbio disponível para {currencies}.',
  proportionLabel: 'Proporção entre ativos e passivos',
  assetsShare: 'Ativos {share}',
  liabilitiesShare: 'Passivos {share}',
  metrics: {
    netWorth: 'Patrimônio líquido',
    netWorthInfo:
      'Valor consolidado dos investimentos menos o saldo em aberto de contas avulsas, parcelamentos e recorrentes até o mês atual.',
    assets: 'Ativos (Investimentos)',
    assetsInfo:
      'Soma de todas as carteiras convertidas para a moeda selecionada com as cotações e câmbios mais recentes.',
    liabilities: 'Passivos em aberto',
    liabilitiesInfo:
      'Saldo pendente de contas não pagas. Despesas recorrentes consideram apenas ocorrências até o mês atual.'
  },
  assets: {
    title: 'Investimentos por carteira',
    description:
      '{portfolios, plural, =0 {Nenhuma carteira} one {# carteira} other {# carteiras}}\u00a0· {positions, plural, =0 {sem posições abertas} one {# posição aberta} other {# posições abertas}}',
    viewConsolidated: 'Ver consolidado',
    empty: 'Você ainda não possui posições abertas em investimentos.',
    managePortfolios: 'Gerenciar carteiras',
    columns: {
      portfolio: 'Carteira',
      share: 'Participação',
      value: 'Valor',
      profitLoss: 'Lucro/Prejuízo'
    }
  },
  liabilities: {
    title: 'Passivos em aberto',
    description:
      '{count, plural, =0 {Nenhuma conta em aberto} one {# conta em aberto} other {# contas em aberto}}',
    viewBills: 'Ver contas',
    empty: 'Nenhum passivo em aberto registrado nas suas finanças pessoais.',
    overdue: 'Vencidos',
    overdueCount:
      '{count, plural, =0 {Nenhuma vencida} one {# conta vencida} other {# contas vencidas}}',
    creditCards: 'Em cartões de crédito',
    creditCardsCount:
      '{count, plural, =0 {Nenhuma conta aberta} one {# conta em cartões} other {# contas em cartões}}',
    columns: {
      kind: 'Natureza',
      bills: 'Contas',
      amount: 'Saldo em aberto'
    },
    billCount:
      '{count, plural, =0 {Nenhuma conta} one {# conta} other {# contas}}',
    kinds: {
      oneTime: 'Contas avulsas',
      installments: 'Parcelamentos',
      recurring: 'Recorrentes (até o mês atual)'
    }
  }
} as const;
