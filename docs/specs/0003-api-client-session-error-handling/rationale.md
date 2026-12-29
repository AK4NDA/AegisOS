# Rationale: API client, session and error handling

## Context

Every screen in the product calls the same `/v1` API under the same rules: cookie session, FastAPI shaped errors, policy denials that must render as locked or not found, a lockout that must never be hammered, and a step up grant that must die with the session. The product spec fixes the behavior contract (section 6.1) and the integration guide fixes the wire format, but nothing decides how that contract is implemented in the frontend: which library carries requests, where server state lives, how errors travel to the UI, and where the code sits in the Clean Architecture layering.

The choice matters because this layer is load bearing for all 16 remaining features. A wrong turn here (a client that swallows errors, a cache that serves stale classified data, a retry loop against a lockout endpoint) propagates everywhere. The team is small and the backend is a fixed contract, so the decision is really about how much machinery to own versus adopt.

## Options considered

### Option 1: Hand rolled fetch wrapper plus hand rolled cache

A single `request()` function over `fetch` with a small module level cache and React context for session state. Fewest dependencies, full control.

**Pros**:

- Zero new runtime dependencies beyond the router
- Nothing to learn; every behavior is visible in our own code

**Cons**:

- Loading, error, stale, and invalidation states get reimplemented per screen or in a bespoke cache that grows complexity fast
- Product spec 6.7 requires invalidation on every mutation class; hand rolling that correctly is the exact problem TanStack Query exists to solve
- No deduplication, no retry policy, no background refetch without building them

### Option 2: TanStack Query plus thin fetch client plus React Router

A typed `fetch` wrapper owns transport and error normalization; TanStack Query owns server state, caching, retries, and invalidation; React Router owns navigation so the global error actions can redirect. Session state lives in the query cache plus a small module for the step up grant.

**Pros**:

- Matches the installed `tanstack-query` and `react-router` skills already recorded in AGENTS.md
- Cache invalidation on mutation is a first class primitive, matching spec 6.7 directly
- Router gives the 401 and enrollment interceptors a real navigation target instead of a callback hack
- Boring, widely used, well documented; easy to hire and operate

**Cons**:

- Two new dependencies and their mental models (query keys, invalidation, loader free library mode)
- The error action map must be wired carefully so global effects do not fire twice under StrictMode or retries

### Option 3: Axios plus TanStack Query

Same architecture as Option 2 but Axios replaces `fetch` for transport.

**Pros**:

- Mature interceptor API and built in JSON/FormData/blob handling
- Slightly nicer error object ergonomics

**Cons**:

- Extra dependency where `fetch` already does everything needed; Axios's interceptor model duplicates what the action map does anyway
- Larger bundle and another abstraction layer for marginal gain

### Option 4: Generated client from the backend OpenAPI schema

Generate typed endpoint functions from the FastAPI OpenAPI document at build time.

**Pros**:

- Types can never drift from the backend contract
- Endpoint surface is complete on day one

**Cons**:

- Requires the backend OpenAPI doc to be available at build time and a codegen step in CI; the backend is a separate repo and the doc may not be published
- Generated clients still need the same transport, error, and session layer underneath, so it adds machinery rather than replacing it
- The agreed scope types only the auth surface now; feature DTOs land with their features either way

## Rationale

Option 2 wins because the hard part of this feature is not the HTTP call, it is state: caching, invalidation, loading and error states, and session lifecycle. TanStack Query is the boring, proven answer to exactly that, it is already the project's recorded direction in AGENTS.md, and its invalidation model maps one to one onto spec 6.7. `fetch` is sufficient for transport and keeps the dependency count honest; Axios adds a layer without solving a problem we have. The generated client is attractive but depends on backend artifacts we do not control and duplicates effort the typed auth module already covers.

The step up grant stays in memory inside the session module rather than the query cache because it is a credential, not server state: it must never be persisted, serialized, or shared across sessions, and the query cache's devtools and persistence patterns are exactly what it must avoid. It is a single slot tagged with a session epoch so a grant minted under one login can never leak into the next, and one `clearSession()` tears down profile, grant, and epoch together. Session bootstrap is a `/me` query so the profile gets the same caching and invalidation discipline as everything else.

## References

**Project sources** (verifiable, in this repo):

- `AGENTS.md`: Clean Architecture layering, strict TypeScript, typed `{ status, detail }` error contract, security posture (no tokens in web storage)
- `frontend-product-spec.md`: sections 2 (roles and clearance), 4.2 and 4.3 (nav matrix, route map), 6.1 (error handling contract), 6.3 (gating helpers), 6.7 (performance and invalidation)
- `frontend-integration-guide.md`: sections 2 (session auth, MFA dance), 3 (step up grant rules), 5 (error contract table)
- `docs/specs/0002-design-system-ui-foundation/`: toast and error banner primitives the error layer surfaces through
- Installed skills under `.agents/skills/`: `tanstack-query`, `react-router`, `vitest`, `msw`

**Practices & standards**:

- Deny by default: hidden resources render indistinguishably from missing ones (404 is "not found", never "forbidden")
- No automatic retry on 429 or integrity failures; retry budget reserved for transient network failure
- HttpOnly cookie sessions; credentials never touch web storage
- Server state in a query cache with explicit invalidation on mutation, never hand synced
