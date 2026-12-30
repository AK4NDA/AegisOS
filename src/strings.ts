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
  'auth.username': 'Username',
  'auth.password': 'Password',
  'auth.signIn': 'Sign in',
  'auth.signingIn': 'Signing in',
  'auth.invalidCredentials': 'Invalid username or password',
  'auth.locked': 'Too many attempts. Try again in',
  'auth.rateLimited': 'Too many requests. Try again shortly.',
  'auth.networkError': 'Network error. Check your connection and try again.',
  'auth.requestFailed': 'The request could not be completed. Try again.',
  'auth.mfaCode': 'Verification code',
  'auth.mfaCodeHint': 'Enter the six digit code from your authenticator app.',
  'auth.mfaVerifying': 'Verifying',
  'auth.invalidCode': 'Invalid code. Try again.',
  'auth.useDifferentAccount': 'Use a different account',
  'auth.mfaExpired': 'Your verification session expired. Please sign in again.',
  'auth.mfaExpiresIn': 'Verification expires in',

  'auth.bootTitle': 'AegisOS Boot Login',
  'auth.bootSubtitle': 'Enter your Username / ID and Passcode to unlock the workstation.',
  'auth.usernameId': 'Username / ID',
  'auth.usernameIdPlaceholder': 'Enter username or agency ID',
  'auth.passcode': 'Passcode',
  'auth.passcodePlaceholder': 'Enter passcode',
  'auth.togglePasscode': 'Toggle passcode visibility',
  'auth.mfaHeading': 'Enter verification code',
  'auth.mfaSubtitle': 'Open your authenticator app and enter the 6-digit code.',
  'auth.mfaCodeLabel': '6-digit code',
  'auth.verifyCode': 'Verify code',
  'auth.backToSignIn': 'Back to sign in',
  'auth.footerAuthorized':
    'AUTHORIZED PERSONNEL ONLY · ALL ACCESS & REDACTION EVENTS ARE IMMUTABLY LOGGED',
  'auth.footerChallenge': 'SINGLE-USE TOKEN · EXPIRY COUNTDOWN ACTIVE',
  'auth.footerEnroll': 'TOTP SHA-1 · 30-SECOND WINDOW · HARDWARE OR APP AUTHENTICATOR',
  'auth.enrollHeading': 'Set up two-step verification',
  'auth.enrollSubtitle': 'Two-step verification is required before accessing protected documents.',
  'auth.enrollRequired': 'REQUIRED',
  'auth.enrollStep1': 'Scan QR code',
  'auth.enrollStep1Body':
    'Scan this code with your authenticator app, or enter the setup key manually.',
  'auth.enrollManualKey': 'Manual setup key',
  'auth.enrollCopy': 'Copy',
  'auth.enrollCopied': 'Copied',
  'auth.enrollStep2': 'Confirm code',
  'auth.enrollStep2Body':
    'Enter the 6-digit code shown in your authenticator app to finish enrollment.',
  'auth.enrollCodeLabel': 'Verification code',
  'auth.enrollSubmit': 'Enable two-step verification',
  'auth.enrollLoading': 'Requesting enrollment details...',
  'auth.enrollStartFailed': 'Could not start enrollment. Try again.',

  'shell.navLabel': 'Primary',
  'shell.logout': 'Log out',
  'shell.profile': 'Profile',
  'shell.alerts': 'Alerts',
  'shell.alertsOpen': 'Alerts, {count} open',
  'shell.placeholder': 'This area is built in a later feature.',

  'gallery.title': 'AegisOS Design System',
  'gallery.subtitle': 'Tactical Obsidian tokens and core components',
} as const

export type StringKey = keyof typeof strings
