import type { LocaleMessages, Messages } from '../catalog';

export default {
  alternative: '{question} <link>{label}</link>',
  fields: {
    invitationCode: 'Invitation code',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm password',
    portfolioName: 'Portfolio name',
    baseCurrency: 'Base currency'
  },
  challenge: {
    prompt: "Confirm you're a person to continue."
  },
  signIn: {
    title: 'Sign in to your account',
    sessionExpired: 'Your session expired. Sign in again.',
    submit: 'Sign in',
    noAccount: 'Have an invitation?',
    createAccount: 'Sign up',
    welcome: 'Signed in as {name}'
  },
  signUp: {
    title: 'Create your account',
    hasAccount: 'Already have an account?',
    signInInstead: 'Sign in',
    steps: {
      details: 'Your details',
      security: 'Security',
      portfolio: 'Portfolio'
    },
    invitationCodeHint:
      'Accounts are created by invitation only. Paste the code you received.',
    progress: 'Step {step, number} of {count, number}',
    firstPortfolioName: 'Main',
    portfolioNameHint: 'You can rename it and create more portfolios later.',
    baseCurrencyHint: 'The portfolio shows every amount in this currency.',
    emailTaken: 'This email is already registered. Sign in to your account.',
    continue: 'Continue',
    submit: 'Create account',
    welcome: 'Account created. Signed in as {name}'
  },
  passwordStrength: {
    label: 'Password strength',
    levels: {
      empty: 'Empty',
      weak: 'Weak',
      fair: 'Fair',
      good: 'Good',
      strong: 'Strong'
    },
    guessable: 'Commonly guessed',
    minLength: 'At least {min, number} characters',
    notEmail: "Doesn't contain your email",
    item: '<hidden>{status, select, met {Met:} other {Not met:}} </hidden>{requirement}',
    announcement: {
      level: 'Password strength: {level}.',
      guessable: 'This is a commonly guessed pattern.',
      allMet: 'All requirements met.',
      missing: 'Requirements not met: {requirements}.'
    }
  },
  signOut: {
    done: 'You signed out',
    failed: "Couldn't sign out. Try again."
  }
} as const satisfies LocaleMessages<Messages['auth']>;
