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

  'gallery.title': 'AegisOS Design System',
  'gallery.subtitle': 'Tactical Obsidian tokens and core components',
} as const

export type StringKey = keyof typeof strings
