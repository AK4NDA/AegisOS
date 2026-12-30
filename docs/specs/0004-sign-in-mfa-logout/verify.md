# Verify: sign in, MFA challenge & logout · spec 0004 · updated 2026-12-29

_Steps derived from spec 0004 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [x] `/login` shows labelled username and password fields; submit disabled while empty or in flight → AC-1
- [x] Wrong credentials show "Invalid username or password" with no hint which field failed → AC-1
- [x] Login returning `mfa_required` lands on `/mfa` with a single six digit input that auto submits at six digits (typing and paste) → AC-2, AC-6
- [ ] Login returning an enrolled profile lands on the role route: user `/vault`, admin `/users`, auditor `/audit` → AC-2
- [x] Login returning `mfa_enrolled: false` lands on `/mfa/enroll` → AC-2
- [ ] 429 `locked` shows a live countdown from `retry_after_seconds`, disables the form, re-enables at zero → AC-3
- [x] 429 without `locked` shows the backoff message and disables the form for five seconds; no automatic retry → AC-4
- [ ] Network failure or unexpected error shows an inline form error and the form stays usable → AC-5
- [x] Wrong MFA code shows "Invalid code", clears the input, shows no attempt counter → AC-7
- [ ] MFA pending lifetime countdown ticks down from `expires_in`; at expiry the app routes to `/login` showing the expired notice once → AC-6
- [ ] "Use a different account" discards the pending token and returns to `/login` → AC-6, AC-9
- [ ] Browser refresh during the MFA challenge loses the pending token and returns to a fresh login → AC-9
- [ ] Logout calls the API, clears session state, and lands on `/login` even when the logout call fails → AC-8
- [ ] An already active session visiting `/login` or `/mfa` is redirected to the role landing route → AC-10
- [ ] All copy comes from `src/strings.ts`; every input has a label; errors announce via `aria-live`; both screens fully keyboard operable → AC-11

## Commands

- [x] `pnpm typecheck` → clean → AC-1 through AC-11
- [x] `pnpm lint` → no new warnings → AC-11
- [x] `pnpm vitest run` → all tests pass, including `src/routes/auth.test.tsx`, `src/infrastructure/pending-auth.test.ts`, `src/presentation/session.test.tsx` → AC-1 through AC-11

## Acceptance-criteria coverage

- AC-1 covered by steps 1, 2, 16 · AC-2 by steps 3, 4, 5 · AC-3 by step 6 · AC-4 by step 7 · AC-5 by step 8 · AC-6 by steps 3, 9, 10, 11 · AC-7 by step 9 · AC-8 by step 12 · AC-9 by steps 10, 11 · AC-10 by step 13 · AC-11 by step 14, 16
