export default {
  categories: {
    HOUSING: 'Moradia',
    UTILITIES: 'Contas de consumo',
    SUBSCRIPTIONS: 'Assinaturas',
    FOOD: 'Alimentação',
    TRANSPORTATION: 'Transporte',
    HEALTH: 'Saúde e bem-estar',
    EDUCATION: 'Educação',
    LEISURE: 'Lazer',
    SHOPPING: 'Compras',
    FINANCIAL: 'Financeiro',
    OTHER: 'Outros'
  },
  categoryExamples: {
    HOUSING: 'Aluguel, condomínio, IPTU, reformas e reparos',
    UTILITIES: 'Luz, água, gás, internet, celular',
    SUBSCRIPTIONS: 'Streaming, aplicativos, software, clubes de assinatura',
    FOOD: 'Mercado, restaurantes, delivery',
    TRANSPORTATION:
      'Combustível, IPVA, seguro do carro, estacionamento, transporte público',
    HEALTH: 'Plano de saúde, farmácia, consultas, academia, cuidados pessoais',
    EDUCATION: 'Escola, faculdade, cursos, livros, material escolar',
    LEISURE: 'Viagens, passeios, eventos, hobbies',
    SHOPPING: 'Roupas, eletrônicos, itens para a casa, presentes',
    FINANCIAL:
      'Empréstimos, fatura do cartão, impostos, seguros, tarifas bancárias',
    OTHER: 'O que não se encaixa nas demais'
  },
  retiredCategories: {
    INSURANCE: 'Seguros',
    TAXES: 'Impostos',
    DEBT: 'Dívidas',
    PERSONAL_CARE: 'Cuidados pessoais'
  },
  paymentMethods: {
    CASH: 'Dinheiro',
    DEBIT_CARD: 'Cartão de débito',
    CREDIT_CARD: 'Cartão de crédito',
    BANK_TRANSFER: 'Transferência bancária',
    PIX: 'Pix',
    BOLETO: 'Boleto',
    DIRECT_DEBIT: 'Débito automático',
    OTHER: 'Outra'
  },
  cardBrands: {
    VISA: 'Visa',
    MASTERCARD: 'Mastercard',
    ELO: 'Elo',
    AMEX: 'American Express',
    HIPERCARD: 'Hipercard'
  },
  frequencies: {
    WEEKLY: 'Semanal',
    MONTHLY: 'Mensal',
    YEARLY: 'Anual'
  },
  perPeriod: {
    WEEKLY: 'por semana',
    MONTHLY: 'por mês',
    YEARLY: 'por ano'
  },
  kinds: {
    ONE_TIME: 'Avulsa',
    INSTALLMENT: 'Parcelada',
    RECURRING: 'Recorrente'
  },
  statuses: {
    PENDING: 'Pendente',
    OVERDUE: 'Vencida',
    PAID: 'Paga',
    CANCELLED: 'Cancelada'
  },
  statusFilters: {
    OPEN: 'Em aberto',
    PENDING: 'Pendentes',
    OVERDUE: 'Vencidas',
    PAID: 'Pagas',
    CANCELLED: 'Canceladas'
  },
  planStatuses: {
    ACTIVE: 'Ativo',
    COMPLETED: 'Concluído',
    CANCELLED: 'Cancelado'
  },
  seriesStatuses: {
    ACTIVE: 'Ativa',
    ENDED: 'Encerrada',
    CANCELLED: 'Interrompida'
  },
  events: {
    CREATED: 'Criação',
    UPDATED: 'Edição',
    CANCELLED: 'Cancelamento',
    RESTORED: 'Restauração',
    PAYMENT_RECORDED: 'Pagamento registrado',
    PAYMENT_CORRECTED: 'Pagamento corrigido',
    PAYMENT_VOIDED: 'Pagamento estornado',
    RECEIPT_RECORDED: 'Recebimento registrado',
    RECEIPT_VOIDED: 'Recebimento estornado',
    RESCHEDULED: 'Reagendamento'
  },
  changedFields: {
    description: 'descrição',
    category: 'categoria',
    subcategory: 'subcategoria',
    paymentMethod: 'forma de pagamento',
    account: 'conta bancária ou cartão',
    notes: 'observações',
    amount: 'valor',
    dueDate: 'vencimento',
    effectiveFrom: 'início da vigência',
    entryDate: 'data da compra',
    principalAmount: 'preço à vista',
    isVariable: 'valor variável',
    endDate: 'data final',
    discount: 'desconto',
    fees: 'juros e multas',
    paidOn: 'data do pagamento',
    method: 'forma de pagamento',
    originalDueDate: 'vencimento da conta',
    creditCard: 'cartão'
  },
  display: {
    toPay: 'A pagar',
    toPayDue:
      'Vencimento <day></day>{distance, select, none {} other {\u00a0· {distance}}}',
    installmentsPaid: 'Parcelas pagas',
    progress: '{paid, number} de {count, number} pagas',
    installmentOf: 'Parcela {number, number} de {count, number}',
    dueIn:
      '{days, plural, =0 {Vence hoje} =1 {Vence amanhã} other {Vence em # dias}}',
    overdueBy: '{days, plural, =1 {Venceu ontem} other {Venceu há # dias}}'
  },
  history: {
    empty: 'Nenhuma alteração registrada',
    none: 'nenhum',
    yes: 'sim',
    no: 'não',
    change: '{field}: {from} → {to}',
    effectiveFrom: 'Vale a partir de {day}',
    showAll: 'Mostrar {count, plural, one {o # evento} other {os # eventos}}',
    showLatest:
      'Mostrar só {count, plural, one {o mais recente} other {os # mais recentes}}',
    card: '{name} final {lastFour}',
    changesFrom: '{changes}, a partir de {day}',
    paid: '{amount} pago',
    paidOn: '{amount} pago em {day}',
    rescheduled:
      '{replaced, plural, =0 {Nenhuma parcela em aberto substituída} one {# parcela em aberto substituída} other {# parcelas em aberto substituídas}} por {scheduled, number}',
    stopped:
      'Interrompida a partir de {day}; {dropped, plural, =0 {nenhuma ocorrência não paga removida} one {# ocorrência não paga removida} other {# ocorrências não pagas removidas}}'
  },
  summary: {
    settledLabel: 'Quanto do previsto já foi quitado',
    settled: '{settled} quitados de {scheduled} previstos',
    withPercent: '{amount} ({percent})',
    same: '{period, select, lastMonth {Igual ao mês passado} other {Mesmo valor que {period}}}',
    more: '{amount} a mais que {period, select, lastMonth {no mês passado} other {{period}}}',
    less: '{amount} a menos que {period, select, lastMonth {no mês passado} other {{period}}}'
  },
  charts: {
    table: 'Tabela: {title}',
    caption: '{title}, em {currency}',
    month: 'Mês',
    showTable: 'Mostrar tabela',
    hideTable: 'Ocultar tabela',
    column: '{month}: {values}',
    columnValue: '{label} {amount}',
    columnWithLink: '{description}. {link}'
  },
  navigation: {
    label: 'Seções de finanças',
    overview: 'Visão geral',
    bills: 'Contas',
    cards: 'Cartões e faturas',
    income: 'Receitas',
    budgets: 'Orçamentos',
    installments: 'Parcelamentos',
    recurring: 'Recorrentes',
    calendar: 'Calendário',
    reports: 'Relatórios'
  },
  form: {
    description: 'Descrição',
    descriptionPlaceholder: 'Ex.: conta de luz',
    category: 'Categoria',
    moreDetailsSection: 'Mais detalhes',
    addMoreDetails: 'Mais detalhes',
    moreDetailsHint: 'Subcategoria, forma de pagamento, conta e observações',
    moreDetailsHintWithCard:
      'Subcategoria, forma de pagamento e cartão, conta e observações',
    subcategory: 'Subcategoria',
    paymentMethod: 'Forma de pagamento',
    noPaymentMethod: 'Não informada',
    account: 'Conta bancária ou cartão',
    notes: 'Observações',
    card: 'Cartão',
    noCard: 'Nenhum cartão específico',
    newCard: 'Novo cartão',
    cardHint: 'Escolha um para que a conta vença com a fatura',
    cardHintInstallments: 'Escolha um para que as parcelas vençam com a fatura',
    cardSetByPlan:
      'Definido no parcelamento: para trocar, edite o parcelamento.',
    billDueDate: 'Vencimento da conta'
  },
  cardPreview: {
    due: 'Pagamento no cartão em {day}',
    statement:
      'Na fatura que fecha em {closing}. A conta mantém o próprio vencimento, {bill}.',
    firstDue: 'Primeiro pagamento no cartão em {day}',
    each: 'Cada conta vence com a fatura em que cai, que fecha no dia {closingDay, number} e vence no dia {dueDay, number}.',
    eachInstallment:
      'Cada parcela vence com a fatura em que cai, que fecha no dia {closingDay, number} e vence no dia {dueDay, number}.'
  },
  cards: {
    digits: '<mask>•••• </mask><hidden>final </hidden>{lastFour}',
    removed: 'Excluído',
    cycle:
      'Fecha no dia {closingDay, number}\u00a0· vence no dia {dueDay, number}',
    openBills:
      '{count, plural, =0 {Nenhuma conta em aberto} one {# conta em aberto} other {# contas em aberto}}',
    manage: {
      title: 'Cartões de crédito',
      description:
        'As contas lançadas em um cartão vencem na data de pagamento da fatura em que caem.',
      empty:
        'Nenhum cartão ainda. Adicione um para escolhê-lo nas suas contas.',
      add: 'Adicionar cartão',
      editNamed: 'Editar {name}',
      deleteNamed: 'Excluir {name}',
      loading: 'Carregando os cartões',
      loadFailed: 'Não foi possível carregar os cartões'
    },
    form: {
      addTitle: 'Adicionar cartão',
      editTitle: 'Editar cartão',
      description:
        'As contas lançadas nele vencem na data de pagamento da fatura.',
      privacy:
        'Nunca informe o número completo do cartão, o código de segurança nem a validade: os quatro últimos dígitos bastam para diferenciar seus cartões.',
      name: 'Nome',
      namePlaceholder: 'Ex.: Nubank',
      lastFourDigits: 'Últimos quatro dígitos',
      brand: 'Bandeira',
      closingDay: 'Dia de fechamento',
      closingDayHint: 'Compras a partir deste dia entram na fatura seguinte',
      dueDay: 'Dia de vencimento',
      dueDayHint: 'O dia em que cada fatura é paga',
      creditLimit: 'Limite de crédito',
      currency: 'Moeda do limite',
      followsNewDays:
        '{count, plural, one {A conta em aberto neste cartão seguirá os novos dias.} other {As # contas em aberto neste cartão seguirão os novos dias.}} Contas com pagamentos mantêm suas datas.',
      submitAdd: 'Adicionar cartão',
      failed: 'Não foi possível salvar o cartão'
    },
    delete: {
      title: 'Excluir {name}?',
      description:
        'As contas e despesas recorrentes lançadas nele mantêm suas datas e mostram o cartão como excluído. Ele não poderá mais ser escolhido para uma conta.',
      confirm: 'Excluir cartão',
      failed: 'Não foi possível excluir o cartão'
    }
  },
  statements: {
    title: 'Cartões e faturas',
    description:
      'Acompanhe limites comprometidos, faturas mês a mês e quite todos os lançamentos abertos de uma fatura em um clique.',
    committedLimit: 'Limite comprometido',
    creditLimit: 'Limite de crédito',
    availableLimit: 'Limite disponível',
    availableLimitOf: 'Disponível: <amount></amount>',
    totalLimitOf: 'Limite: <amount></amount>',
    statementsFor: 'Faturas\u00a0· {card}',
    payStatement: 'Pagar fatura',
    loading: 'Carregando faturas do cartão',
    loadFailed: 'Não foi possível carregar as faturas',
    emptyStatements: 'Nenhum lançamento encontrado neste cartão ainda.',
    dates: 'Fechamento {closing}\u00a0· Vencimento {due}',
    total: 'Total da fatura',
    paid: 'Já pago',
    outstanding: 'Saldo em aberto',
    limitUtilization: 'Uso do limite',
    itemsTable: 'Lançamentos da fatura',
    statuses: {
      OPEN: 'Aberta',
      CLOSED: 'Fechada',
      PAID: 'Paga',
      OVERDUE: 'Vencida'
    },
    columns: {
      description: 'Descrição',
      category: 'Categoria',
      dueDate: 'Vencimento',
      status: 'Situação',
      amount: 'Valor'
    },
    payDialog: {
      title: 'Pagar fatura\u00a0· {card}',
      description:
        'Registra o pagamento integral dos {count, plural, one {# lançamento em aberto} other {# lançamentos em aberto}} da fatura de {month}.',
      amountToPay: 'Total a quitar',
      paidOn: 'Data do pagamento',
      futureDate: 'A data do pagamento não pode ser futura',
      confirm: 'Confirmar pagamento da fatura',
      failed: 'Não foi possível quitar a fatura'
    }
  },
  income: {
    title: 'Receitas e fluxo de caixa',
    description:
      'Registre entradas previstas e recorrentes para acompanhar seu saldo mensal, taxa de poupança e projeção de caixa.',
    currencyLabel: 'Moeda',
    addIncome: 'Nova receita',
    addRecurring: 'Receita recorrente',
    categories: {
      SALARY: 'Salário',
      FREELANCE: 'Freelance',
      BUSINESS: 'Pró-labore / Negócio',
      RENTAL: 'Aluguéis',
      INVESTMENT_WITHDRAWAL: 'Resgate de investimentos',
      GIFT: 'Presente / Doação',
      REFUND: 'Reembolso',
      OTHER: 'Outras receitas'
    },
    statuses: {
      EXPECTED: 'Prevista',
      OVERDUE: 'Em atraso',
      RECEIVED: 'Recebida',
      CANCELLED: 'Cancelada'
    },
    statusFilters: {
      OPEN: 'Em aberto',
      EXPECTED: 'Previstas',
      OVERDUE: 'Em atraso',
      RECEIVED: 'Recebidas',
      CANCELLED: 'Canceladas'
    },
    cashFlow: {
      title: 'Fluxo de caixa projetado',
      description:
        'Comparativo mensal entre receitas previstas e realizadas e despesas agendadas e pagas para os próximos {months, plural, one {# mês} other {# meses}}.',
      horizonLabel: 'Horizonte da projeção',
      horizonOption: '{months, number}M',
      loading: 'Carregando projeção de fluxo de caixa',
      loadFailed: 'Não foi possível carregar o fluxo de caixa',
      plannedIncome: 'Receitas previstas',
      receivedIncome: 'Receitas recebidas',
      plannedExpenses: 'Despesas previstas',
      paidExpenses: 'Despesas pagas',
      netPlanned: 'Saldo líquido projetado',
      savingsRate: 'Taxa de poupança',
      savingsRateInfo:
        'Saldo líquido previsto como parcela da renda obtida. Resgates de investimentos são o seu próprio dinheiro mudando de lugar, por isso não contam como renda nem como poupança; reembolsos reduzem os gastos, mas não são renda obtida.',
      startsFromZeroNote:
        'Acumulado a partir de zero: a projeção parte de saldo inicial zero e incorpora eventuais valores em atraso anteriores ao período.',
      overdueRow: 'Atrasados',
      tableLabel: 'Fluxo de caixa mês a mês',
      columns: {
        month: 'Mês',
        plannedIncome: 'Receitas prev.',
        receivedIncome: 'Receitas real.',
        plannedExpenses: 'Despesas prev.',
        paidExpenses: 'Despesas pagas',
        netPlanned: 'Saldo prev.',
        netRealized: 'Saldo real.',
        savingsRate: 'Poupança',
        cumulative: 'Acumulado a partir de zero'
      }
    },
    entries: {
      title: 'Lançamentos de receitas',
      filter: 'Filtrar receitas',
      status: 'Situação',
      allStatuses: 'Todos',
      expectedFrom: 'De',
      expectedTo: 'Até',
      clearPeriod: 'Limpar período',
      loading: 'Carregando receitas',
      loadFailed: 'Não foi possível carregar as receitas',
      noResults: 'Nenhuma receita corresponde aos filtros selecionados',
      empty:
        'Nenhuma receita registrada para este filtro. Cadastre uma receita avulsa ou recorrente para projetar seu fluxo de caixa.',
      emptyPage: 'A página {page, number} não tem mais receitas.',
      goToPage: 'Ir para a página {page, number}',
      pages: 'Páginas de receitas',
      count:
        '{total, plural, =0 {Nenhuma receita} one {# receita} other {# receitas}}',
      partialProgress:
        'Recebido {received} de {total}\u00a0· Restam {remaining}',
      partialProgressLabel: 'Progresso do recebimento',
      receive: 'Registrar recebimento',
      receipts: 'Recibos / Estornar',
      cancelOccurrence: 'Cancelar ocorrência',
      columns: {
        description: 'Descrição',
        category: 'Categoria',
        expectedDate: 'Data prevista',
        status: 'Situação',
        amount: 'Valor',
        actions: 'Ações'
      },
      cancelDialog: {
        title: 'Cancelar ocorrência “{name}”?',
        description:
          'Esta ocorrência recorrente será marcada como cancelada e sairá da projeção.',
        confirm: 'Cancelar ocorrência',
        failed: 'Não foi possível cancelar a ocorrência'
      },
      delete: {
        title: 'Excluir receita “{name}”?',
        description: 'Esta ação remove o lançamento e não pode ser desfeita.',
        confirm: 'Excluir receita',
        failed: 'Não foi possível excluir a receita'
      }
    },
    recurring: {
      title: 'Receitas recorrentes',
      description:
        'Séries ativas geram ocorrências automaticamente para os próximos 12 meses.',
      loading: 'Carregando receitas recorrentes',
      loadFailed: 'Não foi possível carregar as receitas recorrentes',
      empty:
        'Nenhuma receita recorrente ativa. Adicione salário ou entradas mensais para preencher sua projeção.',
      emptyPage: 'A página {page, number} não tem mais receitas recorrentes.',
      goToPage: 'Ir para a página {page, number}',
      pages: 'Páginas de receitas recorrentes',
      count:
        '{total, plural, =0 {Nenhuma série recorrente} one {# série recorrente} other {# séries recorrentes}}',
      stop: 'Interromper recorrência',
      columns: {
        frequency: 'Frequência',
        nextDate: 'Próxima entrada',
        monthlyEquivalent: 'Equivalente mensal'
      },
      stopDialog: {
        title: 'Interromper “{name}”?',
        description:
          'Entradas futuras ainda não recebidas serão removidas a partir de hoje.',
        confirm: 'Interromper',
        failed: 'Não foi possível interromper a recorrência'
      },
      deleteDialog: {
        title: 'Excluir recorrência “{name}”?',
        description:
          'Remove a série e suas ocorrências ainda não recebidas. Esta ação não pode ser desfeita.',
        confirm: 'Excluir recorrência',
        failed: 'Não foi possível excluir a recorrência'
      }
    },
    form: {
      newTitle: 'Nova receita',
      editTitle: 'Editar receita',
      description: 'Informe o valor, a categoria e a data prevista de entrada.',
      name: 'Descrição',
      namePlaceholder: 'Ex.: Salário, Projeto freelance',
      category: 'Categoria',
      expectedDate: 'Data prevista',
      amount: 'Valor',
      currency: 'Moeda',
      account: 'Conta de destino',
      notes: 'Observações',
      descriptionRequired: 'Informe uma descrição para a receita',
      amountRequired: 'Informe um valor positivo',
      failed: 'Não foi possível salvar a receita'
    },
    receiveDialog: {
      title: 'Registrar recebimento\u00a0· {name}',
      viewTitle: 'Recibos\u00a0· {name}',
      description: 'Confirme o valor recebido e a data efetiva da entrada.',
      viewDescription:
        'Consulte os recebimentos registrados e estorne lançamentos se necessário.',
      expected: 'Valor previsto',
      received: 'Já recebido',
      outstanding: 'Saldo restante',
      amount: 'Valor recebido',
      receivedOn: 'Data do recebimento',
      notes: 'Observações',
      notesPlaceholder: 'Ex.: transferência bancária, parcela inicial',
      confirm: 'Confirmar recebimento',
      receiptsTitle: 'Recebimentos registrados',
      noReceipts: 'Nenhum recebimento registrado ainda.',
      voidReceipt: 'Estornar',
      voidReceiptNamed: 'Estornar recebimento de {amount} em {date}',
      voidConfirmTitle: 'Estornar recebimento?',
      voidConfirmDescription:
        'O recebimento de {amount} em {date} será estornado e voltará ao saldo restante.',
      voidConfirmAction: 'Estornar recebimento',
      voidFailed: 'Não foi possível estornar o recebimento',
      exceedsOutstanding: 'O valor não pode ultrapassar o saldo restante',
      futureDate: 'A data do recebimento não pode ser futura',
      amountRequired: 'Informe um valor positivo',
      failed: 'Não foi possível registrar o recebimento'
    },
    recurringForm: {
      newTitle: 'Nova receita recorrente',
      editTitle: 'Editar receita recorrente',
      description:
        'Ocorrências futuras são geradas automaticamente no horizonte de 12 meses.',
      name: 'Descrição',
      namePlaceholder: 'Ex.: Salário mensal',
      category: 'Categoria',
      frequency: 'Frequência',
      amount: 'Valor',
      currency: 'Moeda',
      startDate: 'Data inicial',
      endDate: 'Data final',
      clearEndDate: 'Limpar',
      isVariable: 'Valor variável',
      isVariableHint: 'Sinaliza que o valor pode oscilar a cada recebimento.',
      account: 'Conta de destino',
      notes: 'Observações',
      descriptionRequired: 'Informe uma descrição',
      amountRequired: 'Informe um valor positivo',
      endBeforeStart: 'A data final deve ser igual ou posterior à inicial',
      failed: 'Não foi possível salvar a receita recorrente'
    }
  },
  budgets: {
    title: 'Orçamentos mensais',
    description:
      'Defina tetos de gasto por categoria, acompanhe alertas a partir de 80% do limite e ative rollover opcional de saldo não utilizado.',
    currencyLabel: 'Moeda dos orçamentos',
    copyPrevious: 'Copiar mês anterior',
    copyFailed: 'Não foi possível copiar os orçamentos do mês anterior',
    add: 'Definir orçamento',
    thisMonth: 'Este mês',
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    editNamed: 'Editar orçamento de {category}',
    deleteNamed: 'Remover orçamento de {category}',
    progressText: '{spent} de {limit} ({percent})',
    loading: 'Carregando orçamentos',
    loadFailed: 'Não foi possível carregar os orçamentos',
    empty: 'Nenhum orçamento configurado para {month} em {currency}.',
    rolloverIncluded:
      'Inclui <amount></amount> de saldo acumulado do mês anterior',
    rolloverReduced: 'Reduzido em <amount></amount> pelo estouro anterior',
    remaining: 'Restam <amount></amount> no limite',
    limitReached: 'Limite mensal atingido',
    overBy: 'Excedido em <amount></amount>',
    totals: {
      title: 'Total dos orçamentos',
      remaining: 'Ainda disponível para gastar',
      gaugeLabel: 'Quanto do limite total já foi gasto',
      gauge: '{spent} gastos de {limit} de limite efetivo'
    },
    statuses: {
      OK: 'Dentro do limite',
      WARNING: 'Atenção (≥ 80%)',
      REACHED: 'Limite atingido (100%)',
      EXCEEDED: 'Excedido'
    },
    form: {
      newTitle: 'Definir orçamento mensal',
      editTitle: 'Editar orçamento',
      description: 'Configure o limite mensal para esta categoria de despesa.',
      category: 'Categoria',
      overwriteHint:
        'Se já houver orçamento para esta categoria neste mês, o valor será atualizado.',
      amount: 'Limite mensal',
      currency: 'Moeda',
      rollover: 'Acumular saldo não gasto (rollover)',
      rolloverHint:
        'Soma automaticamente ao limite o que sobrar do orçamento do mês anterior.',
      rolloverNegative: 'Carregar saldo negativo (estouro)',
      rolloverNegativeHint:
        'Deduz do próximo limite o valor que exceder o orçamento do mês anterior.',
      amountRequired: 'Informe um limite positivo',
      failed: 'Não foi possível salvar o orçamento'
    },
    delete: {
      title: 'Remover orçamento de {category}?',
      description:
        'As despesas registradas continuam intactas; apenas o teto mensal será removido.',
      confirm: 'Remover orçamento',
      failed: 'Não foi possível remover o orçamento'
    }
  },
  notifications: {
    billAdded: 'Conta adicionada',
    billUpdated: 'Conta atualizada',
    billCancelled: 'Conta cancelada',
    billRestored: 'Conta restaurada',
    billDeleted: 'Conta excluída',
    paymentRecorded: 'Pagamento registrado',
    paymentUpdated: 'Pagamento atualizado',
    paymentVoided: 'Pagamento estornado',
    planAdded: 'Parcelamento adicionado',
    planAddedDetail:
      '{description} em {count, plural, one {# parcela} other {# parcelas}}',
    planUpdated: 'Parcelamento atualizado',
    planRescheduled: 'Parcelamento reagendado',
    planCancelled: 'Parcelamento cancelado',
    planDeleted: 'Parcelamento excluído',
    seriesAdded: 'Despesa recorrente adicionada',
    seriesUpdated: 'Despesa recorrente atualizada',
    seriesStopped: 'Recorrência interrompida',
    seriesDeleted: 'Despesa recorrente excluída',
    remindersUpdated: 'Lembretes atualizados',
    remindersOff: 'Nenhuma conta é sinalizada',
    remindersOverdueOnly: 'Somente as contas vencidas são sinalizadas',
    remindersOnDueDay: 'As contas são sinalizadas no dia do vencimento',
    remindersLeadDays:
      'As contas são sinalizadas {days, plural, one {# dia} other {# dias}} antes do vencimento',
    cardAdded: 'Cartão adicionado',
    cardUpdated: 'Cartão atualizado',
    cardBillsMoved:
      '{count, plural, one {# conta em aberto passou para a nova data de pagamento} other {# contas em aberto passaram para as novas datas de pagamento}}',
    cardDeleted: 'Cartão excluído',
    statementPaid: 'Fatura quitada',
    statementPaidDetail:
      '{count, plural, one {# lançamento marcado como pago} other {# lançamentos marcados como pagos}}',
    incomeAdded: 'Receita adicionada',
    incomeUpdated: 'Receita atualizada',
    incomeCancelled: 'Ocorrência de receita cancelada',
    incomeRestored: 'Receita restaurada',
    incomeReceived: 'Recebimento registrado',
    incomeReceiptVoided: 'Recebimento estornado',
    incomeDeleted: 'Receita excluída',
    recurringIncomeAdded: 'Receita recorrente adicionada',
    recurringIncomeUpdated: 'Receita recorrente atualizada',
    recurringIncomeStopped: 'Receita recorrente interrompida',
    recurringIncomeDeleted: 'Receita recorrente excluída',
    budgetSaved: 'Orçamento salvo',
    budgetDeleted: 'Orçamento removido',
    budgetsCopied: 'Orçamentos copiados',
    budgetsCopiedDetail:
      '{count, plural, =0 {Nenhuma categoria nova para copiar} one {# orçamento copiado do mês anterior} other {# orçamentos copiados do mês anterior}}'
  }
} as const;
