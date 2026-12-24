export default {
  instrumentTypes: {
    STOCK: 'Ações',
    ETF: 'ETFs',
    FUND: 'Fundos',
    REIT: 'Fundos imobiliários',
    CRYPTO: 'Criptoativos',
    BOND: 'Renda fixa',
    TREASURY: 'Títulos públicos',
    CASH: 'Caixa',
    OTHER: 'Outros'
  },
  metrics: {
    asset: 'Ativo',
    quantity: 'Quantidade',
    marketValue: 'Valor de mercado',
    allocation: 'Alocação',
    profitLoss: 'Lucro/Prejuízo',
    totalValue: 'Valor total',
    dayChange: 'Variação do dia',
    invested: 'Investido',
    value: 'Valor',
    share: 'Participação',
    pricesAsOf: 'Cotações de <quoted>{time}</quoted>'
  },
  overview: {
    description: '{name}\u00a0· Moeda-base {currency}',
    addAsset: 'Adicionar ativo',
    portfolio: 'Carteira',
    portfolioOption: '{name}\u00a0· {currency}',
    allPortfolios: 'Todas as carteiras',
    consolidatedLink: 'Consolidado',
    gettingStarted: {
      title: 'Primeiros passos',
      description:
        'Esta carteira ainda não tem transações. Adicionar um ativo e registrar o que você comprou preenche esta página com o valor, o desempenho e a alocação dela.',
      complete:
        'Transação registrada. A visão geral agora mostra o valor, o desempenho e a alocação da carteira.',
      done: 'concluído',
      dismiss: 'Ocultar guia',
      dismissFailed: 'Não foi possível ocultar o guia. Tente de novo.',
      loadFailed: 'Não foi possível verificar os ativos desta carteira',
      portfolio: {
        title: 'Confira a carteira',
        description:
          '{name} mostra os valores em {currency}, a moeda-base, convertendo os ativos cotados em outras moedas. Você pode renomeá-la ou trocar a moeda na página Carteiras.',
        action: 'Gerenciar carteiras'
      },
      addAsset: {
        title: 'Adicione um ativo',
        description:
          'Busque pelo código de negociação, como PETR4 ou VOO, e escolha a listagem que você tem. Os resultados mostram o mercado e a moeda de cada listagem quando a fonte os informa.',
        action: 'Adicionar ativo'
      },
      recordTransaction: {
        title: 'Registre o que você comprou',
        description:
          'Informe a compra com data, quantidade e preço. Posições, custos e resultados são calculados a partir das transações registradas.',
        action: 'Registrar transação de {symbol}',
        recorded: 'Transação registrada',
        otherAssets: 'Outros ativos'
      },
      follow: {
        title: 'Acompanhe a carteira aqui',
        description:
          'Esta página passa a mostrar o valor a preços de mercado, a rentabilidade ao longo do tempo e como o dinheiro está alocado. O botão de informação de cada número explica como ele é calculado.'
      }
    },
    loading: 'Carregando sua carteira',
    loadFailed: 'Não foi possível carregar sua carteira',
    noPortfolioTitle: 'Nenhuma carteira ainda',
    noPortfolio:
      'Crie uma carteira para adicionar ativos e acompanhar o valor, o desempenho e a alocação.',
    createPortfolio: 'Criar uma carteira',
    value: {
      title: 'Valor da carteira',
      loadFailed: 'Não foi possível carregar o valor da carteira',
      loading: 'Carregando o valor da carteira',
      empty:
        'Nenhuma posição está aberta agora, então não há o que avaliar. O resultado das posições vendidas continua no desempenho.',
      pricesTip: 'Sobre estas cotações',
      pricesExplanation:
        'As cotações vêm de uma fonte de dados de mercado e podem ter atraso; não são em tempo real. O horário exibido é o da cotação ou do câmbio mais antigo usado no total.',
      definitions: {
        totalValue:
          'Quanto valem as unidades que você tem pelas cotações mais recentes, convertidas para {currency} pelo câmbio mais recente. Só aparece quando todas as posições têm cotação e câmbio.',
        dayChange:
          'Quanto o valor das unidades que você tem agora variou desde o fechamento anterior de cada ativo, pelo mesmo câmbio. Comprar ou vender hoje não conta como variação.',
        invested:
          'Quanto custaram as unidades que você tem: o custo médio, com taxas e impostos, convertido para {currency} pelo câmbio mais recente. Uma venda o reduz pelo custo das unidades vendidas.',
        profitLoss:
          'Valor total menos o investido: o resultado não realizado do que você ainda tem. Resultados de vendas e proventos registrados não entram nele. Os dois usam o câmbio mais recente, então ele não separa a variação do preço da variação do câmbio.'
      },
      marketData: {
        incomplete:
          'Só foi possível avaliar {valued, number} de {held, plural, one {# posição} other {# posições}} em {currency}, por isso os totais não podem ser calculados.',
        costUnconverted:
          'Todas as posições puderam ser avaliadas em {currency}, mas o investido e o lucro/prejuízo não podem ser calculados sem os câmbios abaixo.',
        missingQuotes: {
          unavailable:
            'A fonte de cotações não respondeu para <symbols></symbols>. Isso costuma ser temporário: atualize em alguns minutos.',
          'not-found':
            'A fonte de cotações não tem preço para <symbols></symbols>. Confira {count, plural, one {o código} other {os códigos}} na página do ativo.'
        },
        missingRates: {
          unavailable:
            'A fonte não respondeu para {count, plural, one {o câmbio} other {os câmbios}} de {currencies} para {currency}. Isso costuma ser temporário: atualize em alguns minutos.',
          'not-found':
            'A fonte não tem {count, plural, one {o câmbio} other {os câmbios}} de {currencies} para {currency}.'
        },
        fallback:
          'A fonte de cotações não respondeu, por isso alguns preços são os últimos recebidos.',
        stale: 'As cotações mais recentes têm mais de quatro dias.'
      }
    },
    positions: {
      title: 'Posições',
      loadFailed: 'Não foi possível carregar as posições',
      loading: 'Carregando as posições',
      empty:
        'Ainda não há ativos nesta carteira. Cada um que você adicionar aparece aqui com o valor, a participação na carteira e o resultado.',
      manage: 'Gerenciar ativos',
      table: 'Resumo das posições',
      caption: 'Posições avaliadas em {currency}',
      pages: 'Páginas de posições'
    },
    recentTransactions: {
      title: 'Transações recentes',
      viewAll: 'Ver ativos',
      loadFailed: 'Não foi possível carregar as transações recentes',
      loading: 'Carregando as transações recentes',
      empty:
        'Ainda não há transações registradas. Registre a primeira em "Adicionar transação", na página do ativo; as compras, vendas e proventos aparecem aqui, das mais recentes às mais antigas.'
    },
    income: {
      title: 'Proventos registrados',
      loadFailed: 'Não foi possível carregar os proventos registrados',
      loading: 'Carregando os proventos registrados',
      empty:
        'Ainda não há proventos registrados. Registre dividendos, JCP e juros como transações do ativo que os pagou para acompanhá-los aqui.',
      trailingTotal: 'Últimos 12 meses',
      trailingExplanation:
        'Proventos com data a partir de {since}: a mesma janela dos proventos de 12 meses de cada ativo.',
      total: 'Desde o início',
      type: 'Tipo',
      table: 'Proventos registrados em {currency} por tipo',
      caption: 'Proventos em {currency} por tipo, líquidos de taxas e impostos',
      inCurrency: 'Em {name} ({currency})',
      note: '{currencyCount, plural, one {Líquidos de taxas e impostos, como registrados nas transações: o que foi pago, não uma projeção.} other {Líquidos de taxas e impostos, como registrados nas transações: o que foi pago, não uma projeção. Cada moeda aparece separada, sem conversão.}}'
    }
  },
  positions: {
    title: 'Posições',
    loading: 'Carregando as posições',
    loadFailed: 'Não foi possível carregar as posições',
    emptyTitle: 'Nenhum ativo nesta carteira',
    empty:
      'Adicione um para registrar as transações e acompanhar aqui o valor, o custo e o resultado.',
    addAsset: 'Adicionar ativo',
    noResults: 'Nenhuma posição corresponde à busca e aos filtros',
    allClosedTitle: 'Todas as posições estão encerradas',
    allClosed:
      '{count, plural, one {A posição encerrada está oculta. Ela continua no histórico e nos cálculos.} other {As # posições encerradas estão ocultas. Elas continuam no histórico e nos cálculos.}}',
    closedHidden:
      '{count, plural, one {# posição encerrada oculta. Ela continua no histórico e nos cálculos.} other {# posições encerradas ocultas. Elas continuam no histórico e nos cálculos.}}',
    showClosed: 'Mostrar posições encerradas',
    hideClosed: 'Ocultar posições encerradas',
    emptyPage: 'Não há posições na página {page, number}',
    goToPage: 'Ir para a página {page, number}',
    filter: 'Filtrar posições',
    search: 'Buscar posições',
    searchPlaceholder: 'Buscar por ticker ou nome',
    type: 'Classe',
    allTypes: 'Todas as classes',
    clear: 'Limpar',
    sort: 'Ordenar posições',
    sortBy: 'Ordenar por',
    ascending: 'Ordem crescente',
    descending: 'Ordem decrescente',
    sortFields: {
      symbol: 'Ticker',
      quantity: 'Quantidade',
      averageCost: 'Preço médio',
      marketPrice: 'Preço',
      marketValue: 'Valor',
      allocation: 'Alocação',
      profitLoss: 'Lucro/Prejuízo',
      profitLossPercent: 'Lucro/Prejuízo %'
    },
    columns: {
      symbol: 'Ativo',
      quantity: 'Qtd.',
      averageCost: 'Preço médio',
      marketPrice: 'Preço',
      marketValue: 'Valor',
      allocation: 'Alocação',
      profitLoss: 'Lucro/Prejuízo'
    },
    actions: 'Opções',
    table: 'Tabela de posições',
    caption:
      'Posições avaliadas em {currency}, ordenadas por {field} em ordem {order, select, asc {crescente} other {decrescente}}',
    averageCostOf: 'Preço médio <price></price>',
    held: '<quantity></quantity> em carteira',
    actionsFor: 'Opções de {symbol}',
    viewDetails: 'Ver detalhes',
    newTransaction: 'Nova transação',
    delete: 'Excluir',
    rowsPerPage: 'Linhas por página',
    pages: 'Páginas de posições',
    count:
      '{count, plural, =0 {nenhuma posição} one {# posição} other {# posições}}'
  },
  assets: {
    add: {
      title: 'Adicionar ativo',
      description:
        'Busque pelo ticker para adicionar qualquer instrumento listado, ou pelo nome entre os que você já acompanha.',
      fixedIncomeDescription:
        'Cadastre títulos brasileiros de renda fixa (CDB, LCI, LCA, Tesouro) valorizados na curva por séries oficiais do Banco Central.',
      search: 'Ticker ou nome',
      searchPlaceholder: 'PETR4, AAPL, BTC…',
      searchPattern:
        "A busca aceita apenas letras, algarismos, espaços e . & ' - ^ /",
      searching: 'Buscando…',
      found:
        '{count, plural, =0 {Nenhum instrumento encontrado} one {# instrumento encontrado} other {# instrumentos encontrados}}',
      noListing:
        'Nada está listado como “{search}”. Confira o ticker, como PETR4, AAPL ou BTC.',
      noTracked:
        'Nenhum instrumento que você acompanha corresponde a “{search}”. Para adicionar um novo, busque pelo ticker, como PETR4.',
      marketUnavailable:
        'Não foi possível buscar no mercado agora, então faltam instrumentos que você ainda não acompanha. <retry>Tentar novamente</retry>',
      results: 'Instrumentos encontrados',
      privateBadge: 'Privado',
      newBadge: 'Novo',
      newListingNote:
        'Instrumentos novos são adicionados com o nome, a classe e o setor que o mercado informa, e só você os vê.',
      choiceRequired: 'Escolha um dos instrumentos encontrados',
      alreadyHeld: '{symbol} já está nesta carteira',
      searchFailed: 'Não foi possível buscar os instrumentos',
      failed: 'Não foi possível adicionar o ativo',
      submit: 'Adicionar',
      submitNamed: 'Adicionar {symbol}',
      modes: {
        legend: 'Tipo de cadastro do ativo',
        market: 'Mercado listado',
        fixedIncome: 'Renda fixa nacional'
      },
      fixedIncome: {
        sections: {
          identification: 'Identificação',
          remuneration: 'Remuneração e tributação',
          optionalDetails: 'Vencimento, aplicação e liquidez'
        },
        symbol: 'Código interno',
        symbolHint: 'Até 16 letras ou números (ex.: CDB01, TSEL2029)',
        symbolPlaceholder: 'CDB01',
        type: 'Classe',
        name: 'Nome do título',
        namePlaceholder: 'CDB Banco X 110% CDI 2028',
        indexer: 'Indexador',
        rate: 'Taxa / percentual',
        indexers: {
          CDI_PERCENT: '% do CDI',
          CDI_PLUS: 'CDI + taxa anual',
          IPCA_PLUS: 'IPCA + taxa anual',
          SELIC_PLUS: 'Selic + taxa anual',
          PREFIXED: 'Prefixado anual'
        },
        rateHints: {
          CDI_PERCENT: 'Ex.: 100 para 100% do CDI',
          CDI_PLUS: 'Spread anual em % (ex.: 1,5)',
          IPCA_PLUS: 'Juro real anual em % (ex.: 6,2)',
          SELIC_PLUS: 'Spread anual em % (ex.: 0,15)',
          PREFIXED: 'Taxa anual prefixada em % (ex.: 12,5)'
        },
        issueDate: 'Data de emissão',
        applicationDate: 'Data de aplicação',
        applicationDateHint:
          'Quando houver compras registradas, as datas de compra definem os lotes de IR; esta data serve como referência inicial.',
        maturityDate: 'Vencimento',
        liquidity: 'Liquidez',
        liquidityPlaceholder: 'Diária, D+1, No vencimento…',
        taxExempt: 'Isento de IR',
        taxExemptHint:
          'Ative para LCI, LCA, CRI, CRA ou debêntures incentivadas.',
        unitHint:
          'Moeda fixa em BRL. O título é valorizado na curva a partir de R$ 1,00 na emissão usando séries oficiais do Banco Central.',
        invalidSymbol: 'Informe um código de 1 a 16 letras ou números',
        nameRequired: 'Informe o nome do título',
        nameTooLong: 'Use no máximo {max, number} caracteres',
        liquidityTooLong: 'Use no máximo {max, number} caracteres',
        invalidRate: 'Informe uma taxa maior que zero',
        issueDateRequired: 'Informe a data de emissão',
        maturityBeforeIssue: 'O vencimento deve ser posterior à emissão',
        applicationBeforeIssue:
          'A data de aplicação não pode ser anterior à emissão',
        applicationAfterMaturity:
          'A data de aplicação deve ser anterior ao vencimento'
      }
    },
    deletion: {
      title: 'Excluir {symbol}?',
      description:
        'Todas as transações de {symbol} em {portfolio} são excluídas junto, e isso não pode ser desfeito.',
      confirm: 'Excluir ativo',
      failed: 'Não foi possível excluir o ativo'
    },
    notifications: {
      added: 'Ativo adicionado',
      addedTo: '{symbol} agora está em {portfolio}',
      addTransaction: 'Adicionar transação',
      deleted: 'Ativo excluído',
      migrated: 'Ticker migrado',
      migratedDetail: '{from} atualizado para {to}',
      updated: 'Parâmetros de renda fixa atualizados'
    }
  },
  asset: {
    addTransaction: 'Adicionar transação',
    back: 'Voltar para os ativos',
    loading: 'Carregando este ativo',
    loadFailed: 'Não foi possível carregar este ativo',
    notHeld: '{symbol} não está na sua carteira',
    viewAssets: 'Ver seus ativos',
    previousTickers: 'Anteriormente: {symbols}',
    fixedIncome: {
      title: 'Renda fixa (marcação na curva)',
      editTrigger: 'Editar parâmetros',
      editTitle: 'Editar parâmetros de {symbol}',
      editDescription:
        'Atualize os parâmetros contratuais usados na marcação na curva e na estimativa de imposto de renda.',
      editFailed: 'Não foi possível atualizar os parâmetros',
      remuneration: 'Remuneração',
      rateCdiPercent: '{rate}% do CDI',
      rateAnnual: '{indexer}\u00a0· {rate}% a.a.',
      rateFormats: {
        CDI_PERCENT: '{rate}% do CDI',
        CDI_PLUS: 'CDI + {rate}% a.a.',
        IPCA_PLUS: 'IPCA + {rate}% a.a.',
        SELIC_PLUS: 'Selic + {rate}% a.a.',
        PREFIXED: 'Prefixado {rate}% a.a.'
      },
      curveDateAsOf: 'Marcação na curva de <quoted>{date}</quoted>',
      curveStatus: {
        partialWithDate: 'Marcação parcial: índice disponível até {date}.',
        partialUnavailable:
          'Marcação parcial: índice econômico indisponível no período.',
        estimatedWithMonth:
          'IPCA estimado com base no último índice publicado ({month}).',
        estimated: 'IPCA estimado com base no último índice publicado.',
        partialBadge: 'Parcial',
        estimatedBadge: 'Estimado'
      },
      issueDate: 'Emissão',
      applicationDate: 'Aplicação',
      maturityDate: 'Vencimento',
      liquidity: 'Liquidez',
      taxation: 'Tributação',
      taxExempt: 'Isento de IR',
      taxRegressive: 'IR regressivo (22,5% a 15%)',
      taxRegressiveRate: 'IR regressivo\u00a0· {rate}',
      holdingDays: 'Prazo corrido',
      daysCount: '{count, plural, one {# dia} other {# dias}}',
      estimatedTax: 'IR estimado sobre ganho',
      netValue: 'Valor líquido estimado'
    },
    migrate: {
      trigger: 'Migrar ticker',
      title: 'Migrar ticker de {symbol}',
      description:
        'Atualiza o ticker mantendo todo o histórico de transações e preço médio. Importações futuras com {symbol} continuarão sendo reconhecidas.',
      newSymbol: 'Novo ticker',
      placeholder: 'NOVO3',
      confirm: 'Confirmar migração',
      required: 'Informe o novo ticker',
      sameAsCurrent: 'O novo ticker deve ser diferente de {symbol}',
      invalid: 'Informe um novo ticker válido e diferente do atual',
      failed: 'Não foi possível migrar o ticker'
    },
    market: {
      title: 'Mercado',
      price: 'Preço',
      dayChange: 'Variação do dia',
      previousClose: 'Fechamento anterior',
      priceAsOf: 'Cotação de <quoted>{time}</quoted>',
      type: 'Classe',
      market: 'Mercado',
      currency: 'Moeda',
      sector: 'Setor',
      historyLoadFailed: 'Não foi possível carregar o histórico de preços',
      historyLoading: 'Carregando o histórico de preços',
      priceChange: 'Variação do preço',
      yearRange: 'Intervalo de 52 semanas',
      yearRangePosition:
        'Fechamento atual em {percent} do intervalo de 52 semanas',
      yearLow: 'Mínima',
      yearHigh: 'Máxima',
      chartLabel: 'Fechamentos diários',
      closeOn: '{price} em {day}',
      closesBetween:
        'Fechamentos diários de {firstPrice} em {firstDay} a {lastPrice} em {lastDay}',
      changesSince:
        'Variações em relação ao último fechamento, <price></price>, de <closed>{day}</closed>'
    },
    position: {
      title: 'Posição',
      marketValue: 'Valor de mercado',
      unrealizedProfitLoss: 'Lucro/Prejuízo não realizado',
      quantity: 'Quantidade',
      averageCost: 'Preço médio',
      marketPrice: 'Preço de mercado',
      allocation: 'Alocação'
    },
    returns: {
      title: 'Resultados',
      loadFailed: 'Não foi possível carregar os resultados',
      loading: 'Carregando os resultados',
      empty: 'Os resultados começam com a primeira transação',
      realizedProfitLoss: 'Lucro/Prejuízo realizado',
      incomeReceived:
        '{kind, select, interest {Juros recebidos} other {Proventos recebidos}}',
      trailingIncome:
        '{kind, select, interest {Juros (12M)} other {Proventos (12M)}}',
      yieldOnCost: 'Rendimento sobre o custo (12M)',
      yieldOnCostExplanation:
        'Proventos recebidos nos últimos 12 meses divididos pelo custo da posição.',
      since: 'Primeira transação'
    },
    fundamentals: {
      title: 'Fundamentos',
      loadFailed: 'Não foi possível carregar os fundamentos',
      loading: 'Carregando os fundamentos',
      notApplicable:
        'Fundamentos de empresa não se aplicam à classe deste ativo',
      notFound: 'A fonte de dados de mercado não tem fundamentos deste ativo',
      unavailable:
        'Não foi possível acessar a fonte de dados de mercado para obter os fundamentos',
      notReported: 'Não informado',
      source:
        'Conforme informado por {source}; outras fontes podem calculá-los de outra forma. Só aparecem os indicadores que se aplicam à classe deste ativo.',
      metrics: {
        priceToEarnings: {
          label: 'P/L',
          explanation:
            'Preço dividido pelo lucro por ação dos últimos 12 meses: quanto o mercado paga por cada unidade de lucro anual. Um múltiplo menor pode indicar uma ação mais barata ou menor crescimento esperado, então compare dentro do mesmo setor. As fontes o omitem enquanto o lucro é negativo.'
        },
        dividendYield: {
          label: 'Dividend yield (12M)',
          explanation:
            'Dividendos ou distribuições pagos nos últimos 12 meses divididos pelo preço atual. Pagamentos passados não garantem pagamentos futuros.'
        },
        returnOnEquity: {
          label: 'ROE',
          explanation:
            'Lucro líquido dos últimos 12 meses dividido pelo patrimônio líquido: o lucro obtido sobre o capital dos acionistas. Quanto maior, melhor, a menos que uma dívida elevada o sustente.'
        },
        profitMargin: {
          label: 'Margem líquida',
          explanation:
            'Lucro líquido como parcela da receita dos últimos 12 meses: quanto de cada venda sobra como lucro. As margens variam muito entre setores.'
        },
        debtToEquity: {
          label: 'Dívida/Patrimônio',
          explanation:
            'Dívida total dividida pelo patrimônio líquido no último trimestre divulgado. Acima de 1× a empresa deve mais do que os acionistas aportaram; o nível prudente depende do setor.'
        },
        revenueGrowth: {
          label: 'Crescimento da receita',
          explanation:
            'Receita do último trimestre divulgado comparada à do mesmo trimestre do ano anterior.'
        },
        earningsGrowth: {
          label: 'Crescimento do lucro',
          explanation:
            'Lucro do último trimestre divulgado comparado ao do mesmo trimestre do ano anterior. Oscila muito quando o trimestre anterior lucrou pouco.'
        },
        freeCashFlow: {
          label: 'Fluxo de caixa livre (12M)',
          explanation:
            'Caixa gerado pelo negócio nos últimos 12 meses depois dos investimentos e dos juros, na moeda das demonstrações financeiras. Positivo significa que ele se financia sozinho.'
        }
      }
    },
    transactions: {
      title: 'Transações',
      loadFailed: 'Não foi possível carregar as transações',
      loading: 'Carregando as transações',
      empty:
        'Ainda não há transações deste ativo. Registre uma compra em "Adicionar transação" para abrir a posição; vendas e proventos são registrados da mesma forma.',
      emptyPage: 'Não há transações na página {page, number}',
      goToPage: 'Ir para a página {page, number}',
      pages: 'Páginas de transações'
    },
    history: {
      title: 'Histórico de alterações',
      description:
        'Cada transação adicionada, editada, excluída ou importada neste ativo, da mais recente para a mais antiga. Transações registradas antes da criação deste histórico não aparecem.',
      loadFailed: 'Não foi possível carregar o histórico de alterações',
      loading: 'Carregando o histórico de alterações',
      empty:
        'Ainda não há alterações registradas neste ativo. Adicionar, editar, excluir ou importar uma transação registra a alteração aqui; transações registradas antes da criação deste histórico não aparecem.',
      emptyPage: 'Não há alterações na página {page, number}',
      goToPage: 'Ir para a página {page, number}',
      pages: 'Páginas do histórico de alterações',
      events: {
        CREATED: 'Transação adicionada',
        UPDATED: 'Transação editada',
        DELETED: 'Transação excluída',
        IMPORTED: 'Arquivo importado',
        IMPORT_UNDONE: 'Importação desfeita'
      },
      snapshot: '<type></type> em <day></day>',
      imported:
        '{count, plural, one {# transação importada} other {# transações importadas}} de <file></file>',
      importUndone:
        '{count, plural, one {# transação} other {# transações}} de <file></file> {count, plural, one {removida} other {removidas}}',
      none: 'nenhuma'
    }
  },
  allocation: {
    title: 'Alocação',
    loadFailed: 'Não foi possível carregar a alocação',
    loading: 'Carregando a alocação',
    empty:
      'Nenhuma posição está aberta, então não há o que distribuir. A divisão por ativo, classe, setor e moeda aparece quando a carteira tiver um ativo.',
    groupBy: 'Agrupar alocação por',
    views: {
      type: 'Classe',
      asset: 'Ativo',
      sector: 'Setor',
      currency: 'Moeda'
    },
    captions: {
      type: 'Alocação por classe',
      asset: 'Alocação por ativo',
      sector: 'Alocação por setor',
      currency: 'Alocação por moeda'
    },
    noSector: 'Sem setor',
    noCurrency: 'Moeda desconhecida',
    concentration: {
      largest: 'A maior posição, {symbol}, é {share} da carteira.',
      largestAndTop:
        'A maior posição, {symbol}, é {share} da carteira; as {count, number} maiores somam {topShare}.'
    },
    unpriced:
      'As participações aparecem quando todas as posições têm preço; o valor da carteira mostra quais estão faltando.',
    unknownSector:
      'O setor é informado só para empresas, por isso ETFs, fundos, criptoativos e ativos parecidos não têm um.',
    targets: {
      shareNow: 'Hoje <share></share>',
      targetOf: 'Meta <share></share>',
      toleranceBand: '(±{points})',
      gap: 'Diferença',
      points: '{points} p.p.',
      gapNote:
        'A diferença é a meta menos a participação atual, em pontos percentuais, com o valor que a fecharia ao preço de hoje: positiva abaixo da meta, negativa acima dela. Uma classe que você tem fora do plano tem meta de 0%.',
      gapNoteByAsset:
        'A meta de cada ativo é uma fatia da sua classe. A diferença é essa meta menos a participação atual do ativo na classe, em pontos percentuais, com o valor que a fecharia ao preço de hoje: positiva abaixo da meta, negativa acima dela. Um ativo que você tem numa classe com metas, mas fora do plano, tem meta de 0%.',
      shareOfPortfolio: '<share></share> da carteira',
      shareNowOfClass: 'Hoje <share></share> de {type}',
      targetOfClass: 'Meta <share></share> de {type}',
      portfolioTarget: '≈ <share></share> da carteira',
      noTarget: 'Sem meta',
      classShare: '{share} da carteira',
      classShareWithTarget: '{share} da carteira\u00a0· meta {target}',
      classUnplanned: 'Sem metas por ativo',
      classIncomplete: 'Metas somam {total}',
      incompleteNote:
        'As metas por ativo de {classes} não somam 100%, então a divisão de aportes por ativo fica indisponível. Isso acontece quando um ativo muda de classe: ajuste as metas por ativo.',
      assetSplitNeedsClassTargets:
        'Para dividir um aporte por ativo, defina também as metas por classe: o valor é repartido primeiro entre as classes e depois entre os ativos de cada uma.',
      set: 'Definir metas',
      edit: 'Editar metas',
      setAsset: 'Definir metas por ativo',
      editAsset: 'Editar metas por ativo',
      outsideBand: 'Fora da banda',
      split: 'Dividir um aporte',
      notifications: {
        saved: 'Alocação-alvo salva',
        cleared: 'Alocação-alvo removida'
      },
      form: {
        title: 'Alocação-alvo',
        description:
          'A participação que cada classe de ativo deve ter na carteira, em porcentagem. As metas devem somar 100%; limpe todas as classes para removê-las.',
        fieldLabel:
          '<hidden>Meta de </hidden>{type}<hidden>, em porcentagem</hidden>',
        percentSign: '%',
        classColumn: 'Classe',
        targetColumn: 'Meta (%)',
        toleranceColumn: 'Banda (±, opc.)',
        clearAll: 'Limpar tudo',
        toleranceAria: 'Tolerância de {type} em pontos percentuais',
        tolerancePlaceholder: '±',
        current: 'Hoje {share}',
        notHeld: 'Sem posição',
        status: {
          whole: 'Soma {whole}',
          short: '{total} até agora, faltam {remaining} para distribuir',
          over: '{total} até agora, {over} acima de {whole}',
          cleared: 'Sem metas: salvar as remove'
        },
        failed: 'Não foi possível salvar as metas',
        save: 'Salvar metas'
      },
      assetForm: {
        title: 'Metas por ativo',
        description:
          'A participação-alvo de cada ativo dentro da sua classe, em porcentagem, com uma banda de tolerância opcional (± p.p.). Em cada classe com metas, elas devem somar 100%; deixe uma classe vazia para não planejá-la.',
        assetColumn: 'Ativo',
        targetColumn: 'Meta (%)',
        toleranceColumn: 'Banda (±, opc.)',
        currentOfClass: 'Hoje {share} de {type}',
        notHeld: 'Sem posição',
        targetAria: 'Meta de {symbol} em porcentagem de {type}',
        splitEvenly: 'Dividir igualmente',
        splitEvenlyAria: 'Dividir 100% igualmente entre os ativos de {type}',
        clearClass: 'Limpar',
        clearClassAria: 'Limpar as metas de {type}',
        classStatus: {
          unplanned: 'Sem metas nesta classe'
        },
        status: {
          empty: 'Preencha as metas de ao menos uma classe',
          whole:
            '{count, plural, one {A classe com metas soma {whole}} other {As # classes com metas somam {whole} cada}}',
          pending: 'Ainda não somam {whole}: {classes}'
        },
        toleranceAria: 'Tolerância de {symbol} em pontos percentuais',
        tolerancePlaceholder: '±',
        invalidPercent: 'Informe percentuais válidos entre 0 e 100',
        invalidTolerance: 'Informe tolerâncias válidas entre 0 e 100',
        failed: 'Não foi possível salvar as metas por ativo',
        save: 'Salvar metas por ativo'
      }
    },
    contribution: {
      title: 'Dividir um aporte',
      description:
        'Informe um valor a aportar na carteira. Ele vai para os itens abaixo da meta, na proporção do que falta a cada um depois do aporte.',
      amount: 'Valor',
      submit: 'Dividir',
      loading: 'Dividindo o valor',
      failed: 'Não foi possível dividir o valor',
      caption: 'Divisão de {amount} por classe',
      captionByAsset: 'Divisão de {amount} por ativo',
      class: 'Classe',
      asset: 'Ativo',
      scopeLabel: 'Critério de divisão do aporte',
      scopes: {
        type: 'Por classe',
        asset: 'Por ativo'
      },
      share: 'Valor',
      after: 'Participação depois',
      targetOf: 'Meta {share}',
      targetOfClass: 'Meta {share} de {type}',
      classWithoutAssetTargets:
        'Sem metas por ativo nesta classe: o valor fica com a classe.',
      totalAfter: 'Valor da carteira depois do aporte: {value}',
      unpriced:
        'A divisão aparece quando todas as posições têm preço; o valor da carteira mostra quais estão faltando.',
      basis:
        'Calculado com os preços mais recentes e arredondado ao centavo. Indica um valor por classe, não quais ativos comprar.',
      basisByAsset:
        'O valor é repartido primeiro entre as classes, pelas metas por classe, e depois entre os ativos de cada classe, pelas metas por ativo; a participação depois de cada ativo é dentro da sua classe. Calculado com os preços mais recentes e arredondado ao centavo, sem considerar lotes mínimos ou frações negociáveis.'
    }
  },
  refresh: {
    done: 'Carteira recarregada',
    doneDescription:
      'Os preços são os últimos publicados pela fonte de dados de mercado, então podem não ter mudado.',
    degraded:
      'Carteira recarregada, mas os dados de mercado continuam incompletos ou desatualizados',
    degradedDescription:
      'O valor da carteira mostra o que falta e o que pode ser feito.',
    failed:
      'Parte da carteira não pôde ser recarregada. As seções afetadas mostram o que está desatualizado.'
  },
  performance: {
    title: 'Desempenho',
    loadFailed: 'Não foi possível carregar o desempenho',
    loading: 'Carregando o desempenho',
    emptyPeriod:
      'Nada a exibir neste período: nenhuma posição foi mantida nele, ou faltam os preços. Escolha outro período acima.',
    empty:
      'Ainda não há desempenho para exibir. A linha começa no primeiro dia em que um ativo mantido tem preço de mercado e câmbio, então fica vazia antes disso ou enquanto a fonte de preços não os tiver.',
    period: 'Período',
    ranges: {
      '1W': '1S',
      '1M': '1M',
      '3M': '3M',
      '6M': '6M',
      '1Y': '1A',
      YTD: 'No ano',
      MAX: 'Tudo'
    },
    periods: {
      '1W': 'na última semana',
      '1M': 'no último mês',
      '3M': 'nos últimos três meses',
      '6M': 'nos últimos seis meses',
      '1Y': 'no último ano',
      YTD: 'neste ano',
      MAX: 'desde a primeira transação'
    },
    metric: 'Visualização',
    metrics: {
      value: 'Valor',
      return: 'Rentabilidade'
    },
    compareWith: 'Comparar com',
    realReturn: 'Retorno real (IPCA)',
    realReturnNote:
      'Rentabilidade deflacionada pelo IPCA oficial (Banco Central) no período exibido.',
    realReturnNoteThrough:
      'Rentabilidade deflacionada pelo IPCA oficial (Banco Central), publicado até {month}.',
    realReturnEstimatedThrough:
      'Rentabilidade deflacionada pelo IPCA. IPCA estimado (último publicado: {month}).',
    realReturnEstimated:
      'Rentabilidade deflacionada pelo IPCA. IPCA estimado com base no último índice publicado.',
    realReturnUnavailable:
      'Não foi possível obter a série do IPCA para este período; exibindo retorno nominal.',
    benchmarkSearch: 'Buscar ticker ou índice…',
    benchmarkSearchLabel: 'Buscar benchmark no catálogo',
    benchmarkEconomicGroup: 'Séries econômicas',
    benchmarkMarketGroup: 'Índices e ETFs populares',
    benchmarkCatalogGroup: 'Ativos no catálogo',
    benchmarkSearching: 'Buscando no catálogo…',
    benchmarkNoMatches: 'Nenhum ativo encontrado para “{query}”',
    benchmarkClear: 'Remover comparação',
    benchmarkUseCustom: 'Comparar com {symbol}',
    benchmarks: {
      none: 'Sem comparação',
      CDI: 'CDI (BCB)',
      IPCA: 'IPCA (BCB)',
      SELIC: 'Selic (BCB)',
      BOVA11: 'Ibovespa (BOVA11)',
      VOO: 'S&P 500 (VOO)',
      '^BVSP': 'Índice Bovespa (^BVSP)',
      '^GSPC': 'Índice S&P 500 (^GSPC)',
      IVVB11: 'S&P 500 em BRL (IVVB11)'
    },
    portfolioSeries: 'Carteira',
    valueChart: 'Valor em cada pregão',
    returnChart: 'Rentabilidade em cada pregão',
    pointValue: '{day}: {value}, com {invested} investidos',
    pointReturn: '{day}: {return}',
    pointReturnAgainst: '{day}: {return}; {benchmark}: {benchmarkReturn}',
    investedOn: '{amount} investidos',
    noBenchmarkReturn: 'sem cotação',
    valueChangeTip: 'Sobre esta variação',
    valueChangeExplanation:
      'A variação do valor inclui o dinheiro que entrou e saiu da carteira. Para ver só o resultado dos investimentos, use a visualização de rentabilidade.',
    netContributionNote: 'Inclui {amount} em aportes líquidos',
    investmentGainNote: 'Resultado dos investimentos: {amount}',
    investmentGainTip: 'Sobre este resultado',
    investmentGainExplanation:
      'O resultado dos investimentos é a variação do valor menos os aportes líquidos. Proventos pagos para fora da carteira, como dividendos, entram nele, e as taxas o reduzem.',
    benchmarkCaveat:
      'A rentabilidade de {benchmark} considera só a variação do preço, convertida para {currency}, a partir do primeiro dia do período; proventos não entram.',
    benchmarkWithoutCloses:
      'Não é possível comparar com {benchmark} neste período: a fonte de dados de mercado não tem cotações ou câmbio para ele, ou não respondeu. Atualizar mais tarde pode resolver.',
    benchmarkNotFound:
      '{benchmark} não está disponível para comparação no momento.',
    portfolioBenchmarkNotFound:
      'A comparação padrão desta carteira, {benchmark}, não está disponível no momento.',
    useAsDefault: 'Usar como padrão',
    useAsDefaultFor: 'Usar como padrão de {portfolio}',
    portfolioDefault: 'Padrão da carteira',
    portfolioBenchmarkSaved:
      '{portfolio} agora compara com {benchmark} por padrão',
    portfolioBenchmarkCleared: '{portfolio} agora abre sem comparação',
    gapsExplanation:
      'Um dia em que algum ativo da carteira não tem preço de fechamento ou câmbio, como um feriado em um dos mercados dele, fica de fora em vez de ser avaliado pela metade.',
    returnTip: 'Sobre esta rentabilidade',
    returnExplanation:
      'Rentabilidade ponderada pelo tempo: aportes e resgates não contam como ganho nem como perda, por isso ela pode diferir do lucro/prejuízo.',
    portfolioCaption:
      'Valor e rentabilidade da carteira em cada pregão {period}',
    assetCaption: 'Valor e rentabilidade de {symbol} em cada pregão {period}',
    statistics: {
      title: 'Risco e retorno',
      moneyWeighted: 'Retorno ponderado pelo dinheiro',
      moneyWeightedInfo:
        'A taxa diária única que, aplicada ao dinheiro investido, com cada aporte e resgate contado a partir do próprio dia, leva ao valor final (taxa interna de retorno). Contada desde {since}, o primeiro dia com dinheiro investido. Não aparece quando os aportes e resgates admitem mais de uma taxa.',
      perYear: '{rate} ao ano',
      annualizedTwr: 'Rentabilidade anualizada',
      annualizedTwrInfo:
        'Rentabilidade ponderada pelo tempo dos {days, number} dias desde {since}, expressa como taxa por ano de 365 dias. Só aparece em períodos de pelo menos um ano.',
      maxDrawdown: 'Maior queda',
      maxDrawdownInfo:
        'O maior recuo da rentabilidade ponderada pelo tempo em relação a um pico anterior dentro do período. Aportes e resgates não contam como queda.',
      drawdownRecovered: 'de {peak} a {trough}, recuperada em {day}',
      drawdownNotRecovered: 'de {peak} a {trough}, ainda não recuperada',
      currentDrawdown: 'Abaixo do pico',
      currentDrawdownInfo:
        'Quanto o último dia do período está abaixo da maior rentabilidade ponderada pelo tempo alcançada nele.',
      volatility: 'Volatilidade anualizada',
      volatilityInfo:
        'Desvio-padrão amostral das {observations, number} variações entre pregões do período, multiplicado pela raiz do número de variações por ano observado nele. Só aparece com pelo menos 20 variações.',
      moneyWeightedNominalOnly:
        'O retorno ponderado pelo dinheiro só aparece sem o desconto do IPCA.'
    },
    showTable: 'Desempenho em tabela',
    table: 'Tabela de desempenho',
    columns: {
      day: 'Dia',
      value: 'Valor',
      invested: 'Investido',
      netContribution: 'Aporte líquido',
      return: 'Rentabilidade',
      benchmark: 'Rentabilidade de {symbol}'
    }
  },
  consolidated: {
    description:
      'Todas as suas carteiras agregadas em uma única moeda, unificando ativos repetidos e proventos registrados',
    backToPortfolios: 'Voltar para carteiras',
    currencyLabel: 'Moeda de consolidação',
    summaryTitle: 'Resumo consolidado',
    loadFailed: 'Não foi possível carregar a visão consolidada',
    loading: 'Carregando visão consolidada',
    incompleteQuotes:
      'Foram avaliadas {valued, number} de {held, plural, one {# posição} other {# posições}} em {currency}; algumas cotações ou câmbios estão indisponíveis.',
    concentrationTitle: 'Concentração da carteira consolidada',
    concentrationEmpty:
      'Nenhuma posição precificada para calcular os indicadores de concentração.',
    largestPosition: 'Maior posição',
    topFiveShare: 'Participação das 5 maiores',
    hhi: 'Índice HHI',
    hhiInfo:
      'Índice Herfindahl-Hirschman na escala de 0 a 1 (soma dos quadrados das participações). Abaixo de 0,15 indica diversificação; entre 0,15 e 0,25, concentração moderada; acima de 0,25, concentração elevada.',
    hhiLevels: {
      low: 'Diversificada',
      moderate: 'Moderada',
      high: 'Elevada'
    },
    byPortfolioTitle: 'Participação por carteira',
    portfolioCol: 'Carteira',
    portfolioMeta:
      '{currency}\u00a0· {count, plural, =0 {sem posições} one {# posição} other {# posições}}',
    byTypeTitle: 'Alocação consolidada por classe',
    mergedAssetsTitle: 'Ativos unificados',
    incomeTitle: 'Proventos registrados consolidados',
    incomeNote:
      'Valores líquidos de taxas e impostos registrados nas transações, separados por moeda, sem conversão.',
    incomeEmpty:
      'Ainda não há proventos registrados nas suas carteiras. Registre dividendos, JCP ou juros para acompanhá-los aqui.',
    refresh: 'Atualizar'
  },
  goals: {
    title: 'Metas da carteira',
    loadFailed: 'Não foi possível carregar as metas',
    loading: 'Carregando metas',
    add: 'Nova meta',
    empty:
      'Defina metas de patrimônio ou renda mensal para acompanhar o progresso e simular aportes necessários.',
    targetDateLabel: 'até {date}',
    assumptionLabel: 'Premissa: {rate} a.a.',
    progressLabel: 'Progresso de {name}',
    simulate: 'Simular aportes',
    simulateNamed: 'Simular aportes para {name}',
    editNamed: 'Editar {name}',
    deleteNamed: 'Remover {name}',
    achievedBadge: 'Meta atingida',
    paceHint: 'Ritmo estimado: <amount></amount>/mês para alcançar no prazo',
    remainingHint: 'Faltam <amount></amount> para alcançar a meta',
    unpricedHint:
      'O progresso aparecerá quando todas as posições da carteira tiverem cotação.',
    kinds: {
      NET_VALUE: 'Patrimônio',
      MONTHLY_INCOME: 'Renda mensal (12M)'
    },
    notifications: {
      created: 'Meta criada',
      updated: 'Meta atualizada',
      deleted: 'Meta removida'
    },
    deletion: {
      title: 'Remover meta “{name}”?',
      description:
        'Esta ação remove o acompanhamento da meta e não pode ser desfeita.',
      confirm: 'Remover meta',
      failed: 'Não foi possível remover a meta'
    },
    form: {
      newTitle: 'Nova meta da carteira',
      editTitle: 'Editar meta',
      description:
        'Acompanhe o progresso do patrimônio total ou da renda mensal média dos últimos 12 meses.',
      name: 'Nome da meta',
      namePlaceholder: 'Reserva de emergência, Independência financeira…',
      kind: 'Tipo de meta',
      currency: 'Moeda',
      targetAmount: 'Valor-alvo',
      targetDate: 'Prazo desejado',
      expectedAnnualReturn: 'Retorno anual esperado (%)',
      expectedAnnualReturnHint:
        'Deixe em branco para considerar 0% a.a. (sem retorno composto).',
      expectedAnnualReturnInvalid:
        'Informe um retorno entre 0% e 1.000% ao ano',
      nameRequired: 'Informe um nome para a meta',
      nameTooLong: 'O nome deve ter no máximo {max, number} caracteres',
      amountRequired: 'Informe um valor-alvo positivo',
      failed: 'Não foi possível salvar a meta'
    },
    simulator: {
      title: 'Simulador de aportes\u00a0· {name}',
      description:
        'Simule em quanto tempo a carteira pode atingir a meta com aportes mensais constantes.',
      monthlyContribution: 'Aporte mensal',
      annualReturn: 'Retorno anual esperado (%)',
      annualReturnHint: 'Padrão: 0% a.a. (sem retorno composto).',
      submit: 'Simular',
      monthlyRequired: 'Informe um aporte mensal maior que zero',
      annualReturnInvalid: 'Informe um retorno entre 0% e 1.000% ao ano',
      failed: 'Não foi possível simular esta meta',
      prompt:
        'Informe o aporte mensal e a premissa de retorno anual para calcular a projeção.',
      goalSummary: 'Atual <current></current> de <target></target>',
      assumption: 'Premissa utilizada: {rate} a.a.',
      projectedAmount: 'Valor projetado',
      totalContributed: 'Total aportado',
      totalGrowth: 'Rendimento composto',
      unreachable:
        'Não foi possível atingir a meta no horizonte máximo com os parâmetros informados.',
      achieved: 'Você já atingiu ou superou esta meta.',
      horizonYearsOnly:
        'Prazo estimado: {years, plural, =0 {menos de 1 ano} one {# ano} other {# anos}}',
      horizon:
        'Prazo estimado: {years, plural, =0 {} one {# ano e } other {# anos e }}{months, plural, one {# mês} other {# meses}}'
    }
  }
} as const;
