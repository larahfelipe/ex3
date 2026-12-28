import type { LocaleMessages, Messages } from '../catalog';

export default {
  description: 'Your profile, security details and preferences',
  loadFailed: "Couldn't load your account details",
  loading: 'Loading your account details',
  profile: {
    title: 'Profile',
    description: 'Your name and the email you sign in with',
    email: 'Email',
    saved: 'Profile updated'
  },
  security: {
    title: 'Security',
    description: 'The password you sign in with',
    currentPassword: 'Current password',
    newPassword: 'New password',
    confirmNewPassword: 'Confirm new password',
    signOutNote:
      'Changing your password signs you out on every device, including this one.',
    submit: 'Change password',
    changed: 'Password changed. Sign in with your new password.'
  },
  preferences: {
    title: 'Preferences',
    description:
      'Interface language and appearance, saved to your account across devices',
    languageHint:
      'Applies right away and is saved to your account, so every device you sign in on uses it.',
    themeHint:
      'Choose dark, light, or follow your operating system preference automatically.'
  },
  invitations: {
    title: 'Invitations',
    description:
      'Each code creates one account and expires 7 days after it is created. The full code is shown only when you create the invitation.',
    create: 'Create invitation',
    createFailed: "Couldn't create the invitation",
    loading: 'Loading the invitations',
    loadFailed: "Couldn't load the invitations",
    empty:
      'No invitations yet. Create one and send the code to whoever should have an account.',
    emptyPage: 'Page {page, number} has no invitations.',
    goToPage: 'Go to page {page, number}',
    label: 'Invitations created',
    caption: 'Invitations created, newest first',
    pages: 'Pages of invitations',
    columns: {
      code: 'Code',
      createdAt: 'Created',
      status: 'Status',
      actions: 'Actions'
    },
    codeEnding:
      '<visible>…{hint}</visible><hidden>Code ending in {hint}</hidden>',
    statuses: {
      pending: 'Available',
      expires: 'Expires {date}',
      expired: 'Expired',
      usedBy: 'Used by {email}',
      usedByDeleted: 'Used by a deleted account'
    },
    revoke:
      '{status, select, EXPIRED {Delete} other {Revoke}}<hidden> the invitation ending in {hint}</hidden>',
    revoked: 'Invitation removed',
    revokeDialog: {
      title:
        '{status, select, EXPIRED {Delete} other {Revoke}} the invitation ending in {hint}?',
      description:
        '{status, select, EXPIRED {The invitation has already expired and leaves the list.} other {The code stops working, and whoever received it can no longer create an account with it.}}',
      confirm:
        '{status, select, EXPIRED {Delete invitation} other {Revoke invitation}}',
      failed: "Couldn't remove the invitation"
    },
    codeDialog: {
      title: 'Invitation created',
      description:
        "Copy the code now: it won't be shown again. If you lose it, revoke the invitation and create another.",
      code: 'Invitation code',
      expires: 'Creates one account and expires {date}.',
      copy: 'Copy code',
      copied: 'Code copied.',
      copyFailed: "Couldn't copy. Select the code and copy it.",
      close: 'Close'
    }
  }
} as const satisfies LocaleMessages<Messages['account']>;
