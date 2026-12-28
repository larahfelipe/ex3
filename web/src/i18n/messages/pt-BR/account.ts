export default {
  description: 'Seu perfil, seus dados de segurança e suas preferências',
  loadFailed: 'Não foi possível carregar os dados da sua conta',
  loading: 'Carregando os dados da sua conta',
  profile: {
    title: 'Perfil',
    description: 'Seu nome e o e-mail com que você entra',
    email: 'E-mail',
    saved: 'Perfil atualizado'
  },
  security: {
    title: 'Segurança',
    description: 'A senha com que você entra',
    currentPassword: 'Senha atual',
    newPassword: 'Nova senha',
    confirmNewPassword: 'Confirmar nova senha',
    signOutNote:
      'Alterar a senha encerra sua sessão em todos os dispositivos, inclusive neste.',
    submit: 'Alterar senha',
    changed: 'Senha alterada. Entre com a nova senha.'
  },
  preferences: {
    title: 'Preferências',
    description:
      'Idioma e aparência da interface, salvos na sua conta entre dispositivos',
    languageHint:
      'Vale na hora e fica salvo na sua conta, para valer em todo dispositivo em que você entrar.',
    themeHint:
      'Escolha entre escuro, claro ou seguir automaticamente a preferência do sistema.'
  },
  invitations: {
    title: 'Convites',
    description:
      'Cada código cria uma conta e expira 7 dias depois de criado. O código completo só aparece ao criar o convite.',
    create: 'Criar convite',
    createFailed: 'Não foi possível criar o convite',
    loading: 'Carregando os convites',
    loadFailed: 'Não foi possível carregar os convites',
    empty:
      'Nenhum convite ainda. Crie um e envie o código a quem deve ter uma conta.',
    emptyPage: 'A página {page, number} não tem convites.',
    goToPage: 'Ir para a página {page, number}',
    label: 'Convites criados',
    caption: 'Convites criados, do mais recente',
    pages: 'Páginas dos convites',
    columns: {
      code: 'Código',
      createdAt: 'Criado em',
      status: 'Situação',
      actions: 'Ações'
    },
    codeEnding:
      '<visible>…{hint}</visible><hidden>Código terminado em {hint}</hidden>',
    statuses: {
      pending: 'Disponível',
      expires: 'Expira em {date}',
      expired: 'Expirado',
      usedBy: 'Usado por {email}',
      usedByDeleted: 'Usado por uma conta excluída'
    },
    revoke:
      '{status, select, EXPIRED {Excluir} other {Revogar}}<hidden> o convite terminado em {hint}</hidden>',
    revoked: 'Convite removido',
    revokeDialog: {
      title:
        '{status, select, EXPIRED {Excluir} other {Revogar}} o convite terminado em {hint}?',
      description:
        '{status, select, EXPIRED {O convite já expirou e sai da lista.} other {O código deixa de funcionar, e quem o recebeu não poderá mais criar uma conta com ele.}}',
      confirm:
        '{status, select, EXPIRED {Excluir convite} other {Revogar convite}}',
      failed: 'Não foi possível remover o convite'
    },
    codeDialog: {
      title: 'Convite criado',
      description:
        'Copie o código agora: ele não aparece de novo. Se o perder, revogue o convite e crie outro.',
      code: 'Código de convite',
      expires: 'Cria uma conta e expira em {date}.',
      copy: 'Copiar código',
      copied: 'Código copiado.',
      copyFailed: 'Não foi possível copiar. Selecione o código e copie-o.',
      close: 'Fechar'
    }
  }
} as const;
