# Scope: Admin

Slice 5: the account and security operator surface. User administration plus the alert feed both admin and auditor share. Admins never see documents or the audit log.

## Features

### 15. User administration · needs a decision

`/users`, `/users/new`, `/users/:id`: list with role, clearance, active, and MFA badges; create (user or auditor role only); edit role and clearance; disable/enable; revoke sessions; reset password; reset MFA. Self-demotion and self-disable blocked.
**Done when:** AC-A1 through AC-A4 hold: admin role cannot be created from the UI, changes apply immediately, disable/enable gates login, every action is auditable; the specified confirmations and helper texts render.

- [ ] Design it (spec): `/architect user administration`

### 16. Alerts feed & acknowledge · needs a decision

`/alerts` for admin and auditor: filterable cursor paged feed defaulting to open, acknowledge per row, own alerts not acknowledgeable, and the 60 s bell poll while visible.
**Done when:** AC-L1 through AC-L5 hold: denied reads, sensitive reads, privilege changes, and chain tamper produce visible alerts within one poll cycle; acknowledge updates state and count; own alert rows hide the button.

- [ ] Design it (spec): `/architect alerts feed & acknowledge`
