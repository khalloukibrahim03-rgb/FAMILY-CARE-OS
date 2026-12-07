# Security & Privacy

## Principles

1. **RLS is the access boundary.** Treat every client as untrusted and enforce
   authorization in PostgreSQL policies and server-side functions.
2. **Least-privilege keys.** The app uses the Supabase publishable key only.
   Service-role keys belong only in server-side secrets.
3. **Respect and independence.** Check-ins and care requests are voluntary
   family coordination features, not surveillance or emergency monitoring.
4. **Data minimization.** Collect only information needed for the requested
   family features. Do not infer a person's health or safety from inactivity.

## Account lifecycle

- Authentication is provided by Supabase Auth.
- Session material is stored using the platform secure-storage facilities.
- Password recovery uses Supabase email templates and the configured app link.
- Account deletion runs through the authenticated `delete-account` Edge
  Function. It validates family ownership, purges private Storage objects,
  finalizes eligible empty-family deletion, and deletes the auth user last.
- If Storage cleanup fails, deletion stops and returns a retryable error;
  family rows and the auth account are retained for a safe retry.
- Data export remains a separate release-readiness requirement.

## Invitation and membership security

- Invitation tokens are generated and validated server-side.
- Invitation acceptance must match the signed-in user's invited email.
- Membership roles and ownership changes must be enforced by database
  functions and triggers, not client-side UI checks.
- Ownership transfer must preserve exactly one family owner.

## Phase 1.1 database hardening

Migration `0019_security_hardening.sql` adds:

- A claimant requirement for every `open` to `claimed` care-request transition.
- Immutable notification primary keys.
- A separate admin-only table for internal feedback notes. Existing note text is
  copied before the submitter-readable columns are dropped.
- Two-phase account deletion so Storage cleanup succeeds before database rows
  are removed.

Regression tests are in `supabase/tests/0019_security_hardening.test.sql`.
GitHub Actions runs the database test suite against an isolated local Supabase
stack. These changes must pass CI before they are deployed to hosted Supabase.

## Payments

Payments remain disabled while `PAYMENTS_ENABLED=false`. Do not enable checkout
or subscription gates without explicit product-owner approval.

## Regulatory posture

We do not claim HIPAA compliance. Assess legal, contractual, and jurisdictional
requirements before handling regulated health information or entering a
covered-entity/business-associate relationship.

## Remaining security work

This phase is not a complete security certification. Continue auditing every
RLS policy, invitation and membership function, Storage policy, audit-log path,
rate limit, account export/deletion path, and the product's multi-family
membership design. Never commit `.env` or a service-role key.
