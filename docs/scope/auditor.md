# Scope: Auditor

Slice 6: the compliance and forensic surface. Read only audit log with filters and cursor paging, export, and chain verification whose tamper banner is the product's core promise. Auditors never see documents or users.

## Features

### 17. Audit log browser · needs a decision

`/audit`: filter bar (actor, action, outcome, target, time range) reflected in the URL, table with expandable details JSON and copyable hashes, cursor "Load more" paging, and rate limit backoff.
**Done when:** AC-R1 through AC-R3 hold: only audit data is reachable, filters compose, paging loads everything without duplicates or gaps; details render as safe pretty printed JSON.

- [ ] Design it (spec): `/architect audit log browser`

### 18. Audit export & chain verify · needs a decision

Export dialog (CSV or JSONL with the same filters, truncated header surfaced) and verify run with the prominent valid card or unmissable tamper banner plus evidence export.
**Done when:** AC-R4 and AC-R5 hold: export downloads a file and reports truncation; verify shows the valid result clearly and reserves an obvious tamper state listing bad sequences and head hash.

- [ ] Design it (spec): `/architect audit export & chain verify`
