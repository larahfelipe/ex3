export default {
  types: {
    BUY: 'Compra',
    SELL: 'Venda',
    DIVIDEND: 'Dividendo',
    JCP: 'JCP',
    INTEREST: 'Juros',
    BONUS: 'Bonificação',
    SPLIT: 'Desdobramento / Grupamento',
    TRANSFER_IN: 'Transferência (entrada)',
    TRANSFER_OUT: 'Transferência (saída)'
  },
  splitKinds: {
    split: 'Desdobramento',
    reverseSplit: 'Grupamento',
    splitWithRatio: 'Desdobramento {from, number}:{to, number}',
    reverseSplitWithRatio: 'Grupamento {from, number}:{to, number}',
    splitWithFactor: 'Desdobramento × {factor}',
    reverseSplitWithFactor: 'Grupamento × {factor}',
    notApplicableQuantity: 'Não aplicável a eventos de fator'
  },
  unitPrice: {
    BUY: 'Preço unitário',
    SELL: 'Preço unitário',
    DIVIDEND: 'Valor por unidade',
    JCP: 'Valor por unidade',
    INTEREST: 'Valor por unidade',
    BONUS: 'Custo atribuído por unidade',
    SPLIT: 'Valor do leilão de frações',
    TRANSFER_IN: 'Custo de origem por unidade',
    TRANSFER_OUT: 'Preço unitário (0)'
  },
  fields: {
    type: 'Tipo',
    date: 'Data',
    asset: 'Ativo',
    quantity: 'Quantidade',
    splitFactor: 'Fator',
    fractionProceeds: 'Valor do leilão de frações',
    unitPrice: 'Preço unitário',
    fees: 'Taxas',
    taxes: 'Impostos',
    currency: 'Moeda',
    broker: 'Corretora',
    notes: 'Observações'
  },
  table: {
    label: 'Tabela de transações',
    caption: 'Transações, da mais recente para a mais antiga',
    details: 'Detalhes',
    detailsOf: 'Detalhes<hidden>: {type} de {symbol} em {date}</hidden>'
  },
  details: {
    title: '<tone>{type}</tone> {symbol}',
    executedOn: 'Executada em <executed>{date}</executed>',
    facts: 'Custos e detalhes',
    edit: 'Editar transação',
    delete: 'Excluir transação'
  },
  deletion: {
    title: 'Excluir esta transação?',
    description:
      '{type} de {quantity} {symbol} em {date}. A posição é recalculada sem ela, e isso não pode ser desfeito.',
    splitDescription:
      '{type} de {symbol} em {date}. A posição é recalculada sem ele, e isso não pode ser desfeito.',
    confirm: 'Excluir transação',
    failed: 'Não foi possível excluir a transação'
  },
  form: {
    newTitle: 'Adicionar transação de {symbol}',
    editTitle: 'Editar transação de {symbol}',
    description:
      'Valores em {currency}. Taxas e impostos não informados são registrados como zero.',
    loading: 'Carregando {symbol}',
    typeHints: {
      BUY: 'Adiciona unidades à posição. Preço, taxas e impostos entram no preço médio.',
      SELL: 'Retira unidades da posição e realiza o lucro em relação ao preço médio.',
      DIVIDEND:
        'Provento sobre as unidades em carteira: informe-as e o valor bruto por unidade. A posição não muda.',
      JCP: 'Juros sobre capital próprio das unidades em carteira: informe-as, o valor bruto por unidade e o imposto retido. A posição não muda.',
      INTEREST:
        'Juros sobre as unidades em carteira: informe-as e o valor bruto por unidade. A posição não muda.',
      BONUS:
        'Unidades recebidas em bonificação, ao custo por unidade que a empresa atribuiu, que pode ser zero.',
      SPLIT:
        'Multiplica a quantidade em carteira pelo fator e ajusta o preço médio proporcionalmente. Fator maior que 1 = desdobramento; menor que 1 = grupamento.',
      TRANSFER_IN:
        'Adiciona unidades vindas de outra corretora ou carteira preservando o custo unitário de origem.',
      TRANSFER_OUT:
        'Retira unidades enviadas a outra corretora ou carteira sem realizar lucro ou prejuízo.'
    },
    splitFactorHint:
      'Maior que 1 = desdobramento (ex.: 2 para 1:2). Menor que 1 = grupamento (ex.: 0,1 para 10:1).',
    fractionProceedsHint:
      'No grupamento, a quantidade em carteira é arredondada para baixo em unidades inteiras. Informe o valor recebido no leilão de frações, se houver.',
    reverseSplitEffect: 'Leilão de frações líquido',
    splitEffectDetail: 'Fator {factor}\u00a0· sem fluxo de caixa',
    reverseSplitProceedsDetail: 'Valor do leilão de frações',
    reverseSplitSubmit: 'Registrar grupamento',
    transferOutHint:
      'Transferências de saída removem unidades pelo custo médio atual, sem preço unitário.',
    marketPrice: 'Preço de mercado',
    marketPriceAsOf: 'Preço de mercado de {time}',
    useHeld: 'Usar {quantity} em carteira',
    effect: {
      BUY: 'Custo total',
      SELL: 'Valor líquido da venda',
      DIVIDEND: 'Rendimento líquido',
      JCP: 'Rendimento líquido',
      INTEREST: 'Rendimento líquido',
      BONUS: 'Custo adicionado',
      SPLIT: 'Sem fluxo financeiro',
      TRANSFER_IN: 'Custo transferido',
      TRANSFER_OUT: 'Sem realização'
    },
    effectPending: 'Preencha a quantidade e o preço para ver o total',
    effectOf: {
      units: '{quantity} × {unitPrice}',
      unitsPlusCharges:
        '{quantity} × {unitPrice} + {charges} em taxas e impostos',
      unitsLessCharges:
        '{quantity} × {unitPrice} − {charges} em taxas e impostos'
    },
    decrease: 'Diminuir a quantidade em {step, number}',
    increase: 'Aumentar a quantidade em {step, number}',
    optionalDetails: 'Detalhes opcionais',
    addDetail: {
      fees: '<hidden>Adicionar </hidden>Taxas',
      taxes: '<hidden>Adicionar </hidden>Impostos',
      broker: '<hidden>Adicionar </hidden>Corretora',
      notes: '<hidden>Adicionar </hidden>Observações'
    },
    removeDetail: {
      fees: 'Remover<hidden> taxas</hidden>',
      taxes: 'Remover<hidden> impostos</hidden>',
      broker: 'Remover<hidden> corretora</hidden>',
      notes: 'Remover<hidden> observações</hidden>'
    },
    submit: {
      BUY: 'Adicionar compra',
      SELL: 'Adicionar venda',
      DIVIDEND: 'Adicionar dividendo',
      JCP: 'Adicionar JCP',
      INTEREST: 'Adicionar juros',
      BONUS: 'Adicionar bonificação',
      SPLIT: 'Adicionar desdobramento',
      TRANSFER_IN: 'Registrar transferência de entrada',
      TRANSFER_OUT: 'Registrar transferência de saída'
    },
    failed: 'Não foi possível salvar a transação'
  },
  notifications: {
    recorded:
      '{type, select, BUY {Compra registrada} SELL {Venda registrada} DIVIDEND {Dividendo registrado} JCP {JCP registrado} INTEREST {Juros registrados} SPLIT {Desdobramento registrado} TRANSFER_IN {Transferência de entrada registrada} TRANSFER_OUT {Transferência de saída registrada} other {Bonificação registrada}}',
    recordedDetail: '{quantity} {symbol} a {price} em {date}',
    updated: 'Transação atualizada',
    deleted: 'Transação excluída'
  }
} as const;
