# Security & Privacy

## Principles

1. **RLS is the boundary.** The client is untrusted. Every table is
   deny-by-default; access only through membership/admin helper functions.
2. **Least privilege keys.** The app ships with the anon key only.
   Service-role keys exist solely inside Edge Functions/secrets.
3. **No hidden surveillance.** Parent check-ins and requests are visible
   only to members with the corresponding permission flag; the parent sees
   who can see their data (Phase 3 UI).
4. **Data minimization.** No health metrics, no location tracking, no
   contacts. The parent writes their own check-ins; nothing is inferred.

## Account lifecycle

- Email + password auth (Supabase Auth), email verification enforced by the
  project settings; sessions persisted in the device **Keychain/Keystore**
  via `expo-secure-store` (chunked adapter for large sessions).
- Password recovery through Supabase email; reset lands in
  `familycareos://reset-password`.
- **Account deletion**: Edge Function `delete-account` (service role)
  anonymizes the profile and deletes the auth user; cascades remove family
  memberships, sessions and preferences. Implemented in Phase 2 wiring.
- **Data export**: user-initiated JSON export lands in Phase 11.

## Invitation security

- Tokens are 32 random bytes (hex); the DB stores only the SHA-256 hash.
- 7-day expiry, single pending invitation per family per email, revocable by
  admins; acceptance requires the invitee to be signed in **as the invited
  email**; handled by the `accept_invitation()` function, not client logic.

## Single-owner & role integrity

- `family_members` trigger guarantees exactly one owner per family and
  blocks demotion/removal of the last owner.
- `profiles` trigger blocks self-promotion to `app_role='admin'` and email
  changes through the profile table.

## Payments

- `payments_enabled` is a server-side setting (seeded `false`), exposed
  read-only via `app_config`. Checkout, plan gates and provider calls are
  all disabled while the flag is false.
- No card data ever touches our systems: Stripe tokenizes; RevenueCat
  manages store entitlements. `payment_events` stores provider webhook
  payloads for audit; `subscriptions` is written only by webhooks/functions.

## Abuse & rate limits

- Supabase Auth ships per-IP rate limits for auth endpoints (baseline).
- Sensitive functions (`accept_invitation`, `create_invitation`) validate
  inputs and will gain per-user rate limits (Phase 11).
- Audit logging (`audit_logs`) covers membership changes, task/medication
  mutations and subscription changes.

## Regulatory posture

- **HIPAA**: this is a consumer family app, not a covered-entity service; we
  do **not** claim HIPAA compliance. We do not advertise care of patients;
  medication fields are family-entered information. If a B2B covered-entity
  channel is ever added, a formal HIPAA assessment (and BAA) is required
  first.
- **US state privacy laws** (e.g., California CPRA, Washington My Health My
  Data): privacy policy, consent flows, "delete my data" and "export my
  data" are first-class. My-Health-My-Data-style consent is handled by the
  medication module being opt-in per family.
- Both stores require a privacy policy URL and data-safety forms before
  release (Phase 12 checklist).

## Reporting

Security issues: contact the product owner directly (private channel);
do not open public issues for vulnerabilities.
