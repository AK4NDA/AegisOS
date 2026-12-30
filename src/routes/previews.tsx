import { useState } from 'react'
import type { MfaEnrollStart } from '../infrastructure/api/types'
import { setPendingAuth } from '../infrastructure/pending-auth'
import { EnrollPage, MfaPage } from './auth'

const PREVIEW_ENROLL: MfaEnrollStart = {
  secret: 'JBSWY3DPEHPK3PXP',
  otpauth_uri: 'otpauth://totp/AegisOS:preview?secret=JBSWY3DPEHPK3PXP',
  qr_svg:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><rect width="29" height="29" fill="#fff"/><path fill="#0B0F0D" d="M1 1h7v7H1zM2 2v5h5V2zM3 3h3v3H3zM21 1h7v7h-7zM22 2v5h5V2zM23 3h3v3h-3zM1 21h7v7H1zM2 22v5h5v-5zM3 23h3v3H3zM10 1h2v2h-2zM14 1h3v2h-3zM18 2h2v3h-2zM10 4h3v2h-3zM14 5h2v3h-2zM1 10h2v2H1zM5 10h3v3H5zM10 9h4v2h-4zM16 9h2v4h-2zM20 10h3v2h-3zM25 10h3v3h-3zM2 14h3v2H2zM7 14h2v3H7zM11 13h3v3h-3zM16 15h4v2h-4zM22 14h2v3h-2zM26 15h2v2h-2zM1 17h3v2H1zM6 18h3v2H6zM11 18h2v2h-2zM15 18h3v3h-3zM20 18h4v2h-4zM26 18h2v3h-2zM10 21h3v2h-3zM15 22h2v3h-2zM19 21h3v3h-3zM24 21h4v2h-4zM10 25h2v3h-2zM14 26h4v2h-4zM20 25h3v3h-3zM25 25h3v3h-3z"/></svg>',
}

export function MfaPreviewPage() {
  const [ready] = useState(() => {
    setPendingAuth('preview-token', 300)
    return true
  })
  return ready ? <MfaPage /> : null
}

export function EnrollPreviewPage() {
  return <EnrollPage previewData={PREVIEW_ENROLL} />
}
