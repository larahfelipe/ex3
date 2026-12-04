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
  }
} as const;
