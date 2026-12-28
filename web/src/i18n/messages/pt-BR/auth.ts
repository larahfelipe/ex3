export default {
  alternative: '{question} <link>{label}</link>',
  fields: {
    invitationCode: 'Código de convite',
    email: 'E-mail',
    password: 'Senha',
    confirmPassword: 'Confirmar senha',
    portfolioName: 'Nome da carteira',
    baseCurrency: 'Moeda-base'
  },
  challenge: {
    prompt: 'Confirme que você é uma pessoa para continuar.'
  },
  signIn: {
    title: 'Entre na sua conta',
    sessionExpired: 'Sua sessão expirou. Entre novamente.',
    submit: 'Entrar',
    noAccount: 'Recebeu um convite?',
    createAccount: 'Criar conta',
    welcome: 'Você entrou como {name}'
  },
  signUp: {
    title: 'Crie sua conta',
    hasAccount: 'Já tem conta?',
    signInInstead: 'Entrar',
    steps: {
      details: 'Seus dados',
      security: 'Segurança',
      portfolio: 'Carteira'
    },
    invitationCodeHint:
      'As contas são criadas só com convite. Cole o código que você recebeu.',
    progress: 'Etapa {step, number} de {count, number}',
    firstPortfolioName: 'Principal',
    portfolioNameHint: 'Você pode renomeá-la e criar outras carteiras depois.',
    baseCurrencyHint: 'A carteira mostra todos os valores nesta moeda.',
    emailTaken: 'Este e-mail já está cadastrado. Entre na sua conta.',
    continue: 'Continuar',
    submit: 'Criar conta',
    welcome: 'Conta criada. Você entrou como {name}'
  },
  passwordStrength: {
    label: 'Força da senha',
    levels: {
      empty: 'Vazia',
      weak: 'Fraca',
      fair: 'Razoável',
      good: 'Boa',
      strong: 'Forte'
    },
    guessable: 'Fácil de adivinhar',
    minLength: 'Pelo menos {min, number} caracteres',
    notEmail: 'Não contém seu e-mail',
    item: '<hidden>{status, select, met {Atendido:} other {Não atendido:}} </hidden>{requirement}',
    announcement: {
      level: 'Força da senha: {level}.',
      guessable: 'É um padrão fácil de adivinhar.',
      allMet: 'Todos os requisitos atendidos.',
      missing: 'Requisitos não atendidos: {requirements}.'
    }
  },
  signOut: {
    done: 'Você saiu da sua conta',
    failed: 'Não foi possível sair. Tente novamente.'
  }
} as const;
