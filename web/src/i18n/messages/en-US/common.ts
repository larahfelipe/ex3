import type { LocaleMessages, Messages } from '../catalog';

export default {
  actions: {
    back: 'Back',
    cancel: 'Cancel',
    clearAll: 'Clear all',
    clearRefinements: 'Clear search and filters',
    clearSearch: 'Clear search',
    close: 'Close',
    delete: 'Delete',
    edit: 'Edit',
    refresh: 'Refresh',
    retry: 'Try again',
    save: 'Save',
    saveChanges: 'Save changes',
    settings: 'Settings'
  },
  states: {
    loading: 'Loading',
    notAvailable: 'Unavailable',
    stale: "This data couldn't be refreshed and may be out of date"
  },
  pagination: {
    previous: 'Previous page',
    next: 'Next page',
    position: 'Page {page, number} of {totalPages, number}',
    positionWithDetail:
      'Page {page, number} of {totalPages, number}\u00a0· {detail}'
  },
  form: {
    optionalLabel: '<label></label><muted> (optional)</muted>',
    optionalSectionTitle: '<title></title><muted>\u00a0· Optional</muted>',
    datePlaceholder: 'Pick a date',
    currency: 'Currency',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    labelInCurrency: '{label}<hidden> in {currency}</hidden>'
  },
  personName: {
    firstName: 'First name',
    lastName: 'Last name'
  },
  searchableSelect: {
    search: 'Search',
    noResults: 'Nothing matches “{query}”',
    results:
      '{count, plural, =0 {No options found} one {# option found} other {# options found}}'
  },
  confirmDeletion: {
    typeToConfirm: 'Type <strong>{phrase}</strong> to confirm',
    mismatch: "The text doesn't match the name above"
  },
  metric: {
    about: 'About: {label}'
  },
  history: {
    changeValue:
      '<from></from><hidden> changed to </hidden><arrow></arrow><to></to>'
  },
  calendar: {
    dialog: 'Choose a date',
    month: 'Month',
    year: 'Year',
    today: 'Today'
  },
  toasts: {
    region: 'Notifications',
    close: 'Close notification'
  },
  fallback: {
    title: 'Something went wrong',
    description:
      "This page couldn't be shown. Try again, and if it keeps happening, come back later.",
    retry: 'Try again'
  },
  notFound: {
    title: 'Page not found',
    description: 'The address may be wrong, or the page may no longer exist.',
    action: 'Go to the overview'
  },
  language: {
    label: 'Language',
    failed: "Couldn't change the language. Try again."
  },
  theme: {
    label: 'Theme',
    failed: "Couldn't save your theme preference. Try again.",
    options: {
      dark: 'Dark',
      light: 'Light',
      system: 'System'
    }
  },
  privacy: {
    hide: 'Hide amounts',
    show: 'Show amounts',
    hideShort: 'Privacy',
    showShort: 'Show amounts',
    shortcut: 'Alt+P',
    hiddenValue: 'Amount hidden by privacy mode'
  },
  commandPalette: {
    title: 'Quick search',
    description: 'Jump to pages, positions, bills or quick actions',
    trigger: 'Search',
    shortcut: 'Ctrl+K',
    placeholder: 'Jump to page, asset, bill or action...',
    empty: 'No results for “{query}”',
    results:
      '{count, plural, =0 {No results} one {# result} other {# results}}',
    loadingMore: 'Loading positions and bills...',
    current: 'Current',
    switchTheme: 'Switch to {theme} theme',
    switchLanguage: 'Switch language to {language}',
    hints: {
      navigate: 'navigate',
      open: 'open',
      close: 'close'
    },
    groups: {
      navigation: 'Navigation',
      positions: 'Open positions',
      bills: 'Open bills',
      actions: 'Quick actions'
    }
  }
} as const satisfies LocaleMessages<Messages['common']>;
