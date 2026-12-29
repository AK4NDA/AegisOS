/**
 * All user facing copy lives here. Keys use flat dot notation with a feature
 * prefix (classification.level1, modal.close) so a future i18n layer can
 * namespace without a refactor.
 */
export const strings = {
  'classification.level1': 'UNCLASSIFIED',
  'classification.level2': 'RESTRICTED',
  'classification.level3': 'CONFIDENTIAL',
  'classification.level4': 'SECRET',
  'classification.level5': 'TOP SECRET',

  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.loading': 'Loading',
  'common.retry': 'Retry',

  'button.primary': 'Continue',
  'button.secondary': 'Back',
  'button.danger': 'Purge Permanently',

  'input.label': 'Label',
  'input.placeholder': 'Enter value',
  'input.required': 'This field is required',

  'empty.title': 'Nothing here yet',
  'empty.description': 'Items will appear here once they exist.',

  'errorBanner.title': 'Something went wrong',
  'errorBanner.description': 'The request could not be completed. Try again.',

  'error.sessionExpired': 'Your session has expired. Please sign in again.',
  'error.rateLimited': 'Too many requests. Please wait a moment and try again.',
  'error.integrityFailed': 'Stored file integrity check failed. Contact an administrator.',
  'error.bootstrap': 'Could not reach the server. Check your connection and try again.',

  'auth.signInTitle': 'Sign in',
  'auth.mfaTitle': 'Two factor verification',
  'auth.enrollTitle': 'Set up two factor authentication',
  'auth.comingSoon': 'This screen is built in a later feature.',

  'shell.navLabel': 'Primary',
  'shell.logout': 'Log out',
  'shell.placeholder': 'This area is built in a later feature.',

  'gallery.title': 'AegisOS Design System',
  'gallery.subtitle': 'Tactical Obsidian tokens and core components',
} as const

export type StringKey = keyof typeof strings
