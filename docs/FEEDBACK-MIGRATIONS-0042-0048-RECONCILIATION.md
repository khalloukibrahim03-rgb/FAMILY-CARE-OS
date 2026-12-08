# Feedback Migrations 0042 and 0048 — Conflict Review

**Review date:** 2026-12-08  
**Scope:** Static review of 0042, 0048, their pgTAP tests, and the submit-anonymous-feedback Edge Function.  
**Database status:** No migrations applied; hosted Supabase project was not modified.

## Executive answer

**0048 is additive to 0042, not a replacement for the authenticated-user rate limit. The required order is 0042 first, then 0048.**

Migration 0048 uses CREATE OR REPLACE on the trigger function introduced by 0042. It preserves the authenticated-user branch and adds a service-role branch for anonymous rows (user_id IS NULL). It also adds a separate IP-hash quota table and RPC for the anonymous Edge Function.

0048 does not create the three feedback triggers. Those triggers are created by 0042 and must already exist. Applying 0048 without 0042 would not install the feedback trigger enforcement.

## 1. Exact behavior in 0042

Migration 0042:

1. Replaces INSERT policies on feedback, feature_requests, and bug_reports so direct inserts are allowed only to the authenticated database role and only when user_id = auth.uid().
2. Installs app.enforce_feedback_rate_limit() as a BEFORE INSERT trigger on all three tables.
3. Rejects a missing auth.uid() or a new.user_id that differs from the authenticated user.
4. Takes pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0)), serializing all three feedback types for the same user within the transaction.
5. Counts that user's existing rows across all three tables in the preceding rolling 24 hours.
6. Rejects the next insert when the count is already 10.

Result: an authenticated user can submit at most 10 combined feedback items in any rolling 24-hour window. Anonymous direct table inserts are rejected. The database trigger is the enforcement boundary, not the client.

## 2. Exact behavior added by 0048

Migration 0048 adds:

### A. A separate anonymous quota store

public.anonymous_feedback_rate_limits stores one row per 64-character lowercase hexadecimal IP hash, with a window start, count, and update timestamp. RLS is enabled and all table privileges are revoked from PUBLIC, anon, authenticated, and service_role.

### B. A privileged quota RPC

app.consume_anonymous_feedback_rate_limit(p_ip_hash) is SECURITY DEFINER. Execution is revoked from PUBLIC, anon, and authenticated and granted to service_role only.

It atomically inserts or updates the row for the supplied IP hash. The quota is **five anonymous submissions per fixed 24-hour window**, not a rolling 24-hour window. The upsert serializes concurrent increments for the same hash through the row's unique-key conflict. A sixth call raises anonymous_feedback_rate_limit_exceeded; because the function raises inside the RPC transaction, that failed increment is rolled back.

### C. A replacement trigger-function body

0048 uses CREATE OR REPLACE FUNCTION app.enforce_feedback_rate_limit():

- If auth.role() = 'service_role' and new.user_id IS NULL, it returns immediately, allowing the trusted server-side anonymous insertion path.
- Otherwise it retains 0042's authenticated-user check, per-user advisory transaction lock, combined count across all three tables, rolling 24-hour window, and limit of 10.

The existing three triggers remain attached to the replaced function because CREATE OR REPLACE FUNCTION preserves the function identity. 0048 does not recreate those triggers.

### D. The Edge Function path

The repository contains supabase/functions/submit-anonymous-feedback/index.ts. It:

1. Is configured with verify_jwt = false, so it is intentionally callable without a user JWT.
2. Validates the request kind and text fields.
3. Reads a client IP from cf-connecting-ip, x-real-ip, or x-forwarded-for.
4. HMAC-SHA256 hashes that IP using the server-side service-role key as the HMAC secret.
5. Calls consume_anonymous_feedback_rate_limit using a service-role Supabase client.
6. Inserts a row with user_id = null into the appropriate feedback table using that server-side client.

The service-role key is read only from the Edge Function environment in the source reviewed here. No secret value was read, changed, or exposed in this review.

## 3. Does 0048 replace 0042?

**No. It extends it, while replacing only the trigger function's implementation.**

| Submission type | 0042 behavior | Behavior after 0048 |
|---|---|---|
| Authenticated user, direct insert with own user_id | Up to 10 combined rows per rolling 24h; advisory-lock protected | Unchanged: same 10-per-user rolling limit and advisory lock |
| Authenticated user spoofing another user_id | Rejected | Still rejected |
| Anonymous direct insert using anon role | Rejected by RLS policy and trigger | Still rejected |
| Anonymous insert through the intended Edge Function | Not supported by 0042 | Intended to be accepted up to 5 per IP hash per fixed 24h window |
| Service-role insert with null user_id | Rejected by the 0042 trigger's auth.uid() check | Accepted by the replacement trigger body |

The policies created by 0042 are not removed or broadened by 0048. The anonymous Edge Function uses the server-side service role; it does not grant direct table INSERT access to anon clients.

## 4. Correct migration order

**Required: 0042 → 0048.**

Reason:

- 0042 creates app.enforce_feedback_rate_limit() and attaches its three triggers.
- 0048 replaces that function body and assumes the triggers already exist.
- 0048 creates the anonymous quota table and RPC used by the Edge Function.
- 0048 does not create the feedback triggers itself.

Applying 0048 before 0042 is not a valid deployment sequence for this design. Applying 0042 alone leaves anonymous submissions disabled. Applying 0042 and then 0048 keeps authenticated submissions protected while adding the intended anonymous Edge Function path.

This does **not** mean 0048 should be included automatically in the already reviewed 0040–0047 batch. It is a separate migration and needs a separate owner approval after the risks below are accepted.

## 5. Security boundary requiring owner attention

There is one important distinction between the intended application flow and what the database strictly enforces:

The replacement trigger accepts any insert for which the database sees auth.role() = 'service_role' and new.user_id IS NULL. It does **not** itself verify that consume_anonymous_feedback_rate_limit() was called in the same request or transaction.

The current Edge Function follows the intended sequence (consume IP quota, then insert), and anon/authenticated clients cannot execute the quota RPC or directly insert anonymous rows. However, any other server-side code holding the service-role credential could insert a null-user feedback row without consuming the IP quota. Service-role credentials therefore remain a critical trust boundary.

**Accepted risk (not a blocker for this PR):** the service-role/null-user bypass is accepted for now because service-role credentials remain server-side only; this does not remove the need to keep that credential tightly restricted.

Possible hardening for a later, separately approved change: combine quota consumption and row insertion behind one SECURITY DEFINER database function, or add a database-verifiable transaction-scoped authorization marker that the trigger checks. No such change is included here.

Additional operational checks before enabling the Edge Function:

- Verify the platform/proxy guarantees the provenance of cf-connecting-ip, x-real-ip, or the selected x-forwarded-for value. Client-controlled IP headers would weaken per-IP throttling.
- Verify the Edge Function is actually deployed and its environment is configured by the owner; this review did not deploy it or inspect secrets.
- Confirm the function's service-role credential is available only server-side.
- Test quota behavior across all three feedback tables and concurrent requests sharing the same IP hash.
- Confirm privacy/retention expectations for the IP-hash quota table and its rows.
- Remember that changing the HMAC secret changes the resulting hashes and effectively starts new per-IP quota buckets; do not rotate secrets as part of this migration review.

## 6. Recommendation

1. Keep the requested 0040–0047 analysis batch separate.
2. If anonymous feedback is desired, review and approve 0048 as a separate follow-on migration, strictly after 0042.
3. Before hosted rollout, resolve whether the service-role-only bypass is an acceptable trust boundary or whether the database should enforce quota consumption and insertion atomically.
4. Run the existing 0048 pgTAP test and an Edge Function integration test on an isolated local/staging project. The existing 0048 test checks the RPC's 1–5 allowance, sixth-call rejection, reset, service-role null-user insertion, and anon direct-insert denial; it does not by itself prove the HTTP Edge Function's IP-header trust or that every server-side insert consumes a quota slot.

## 7. Verification status

- 0042 migration and test source: inspected.
- 0048 migration and test source: inspected.
- submit-anonymous-feedback Edge Function source: inspected.
- Migration ordering: established from function/trigger dependencies.
- Concurrency test requested for 0042: added as a separate pgTAP test in the companion PR.
- GitHub Actions `database-tests` run 226 passed on commit `631cbad3606e130f0b214d9eed2096c485529bbc`: 30 test files, 299 assertions, including `0042_feedback_rate_limit_concurrency.test.sql` (`Result: PASS`). The `CI` workflow run 367 also passed on the same commit.
- Hosted migration execution, Edge Function deployment, secret access, and configuration changes: none.
