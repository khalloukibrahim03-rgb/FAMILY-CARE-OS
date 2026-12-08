# Phase 1 — Database Reconciliation Report

**Review date:** 2026-12-08  
**Reviewed ref:** main at 8e0eb9ce475c43827a92e6f6bb0064bfd763fbcf  
**Hosted project:** nazpagmkoayxpuiqdsov  
**Hosted baseline:** migrations 0001–0039, confirmed by a read-only migration-history query  
**Scope:** migrations 0040–0047 only  
**Status:** Static source review; no migrations applied and no database objects or secrets changed.

## 1. Executive risk assessment

**Overall risk: medium-to-high until staged validation.** The eight requested migrations contain no table drops, column drops, bulk data deletes, or direct rewrites of application rows. The primary risk is changed authorization behavior at the Storage and feedback boundaries, plus compatibility with the deployed bucket configuration and real upload flows.

- 0040 removes a redundant unique index and consolidates settings SELECT policies.
- 0041 and 0044 add admin-check and aggregate-metrics RPCs.
- 0042 changes direct feedback inserts to authenticated-only and adds a per-user rolling rate limit.
- 0043 and 0045 add/extend Memory Vault Storage upload authorization.
- 0046 tightens album/memory mutation authorization and adds immutable-media guards.
- 0047 validates Council media metadata and replaces the post-upload Storage policy with a metadata-bound rule.

**No migration in 0040–0047 is a direct destructive-data migration.** This does not mean every rollback is behavior-neutral: restoring old policies can re-open access or weaken upload checks. Rollbacks must be controlled recovery decisions, not blindly executed inverse SQL.

### Repository-scope discrepancy

The current main tree also contains 0048_secure_anonymous_feedback.sql and its pgTAP test. This review deliberately excludes 0048 from the requested 0040–0047 batch. However, 0048 changes the feedback behavior introduced by 0042 and adds a separate service-role Edge Function path. The current docs/SECURITY-PRIVACY.md says anonymous feedback is unsupported, so documentation and repository state are not aligned. Before any deployment beyond 0047, the owner must decide explicitly whether 0048 is in scope and review it separately. Do not silently include it in this batch.

The connected hosted migration history was read and contains versions through 0039_refresh_invitation_citext_reference; no 0040–0048 entries were reported. No migration execution or write operation was performed against the hosted project.

## 2. Migration-by-migration review

| Migration | Change and dependency | Data impact | Risk |
|---|---|---|---|
| 0040 | Drops the duplicate pending-invitation index created by 0028; replaces overlapping system_settings SELECT policies created/adjusted by 0032 and 0034. Depends on 0003's original unique index, 0028's duplicate index, and public-config grants/policies from 0032–0034. | No row changes. Drops only a redundant index; the original family_invitations_one_pending unique partial index remains. | Low, if the original index exists with the expected definition. |
| 0041 | Adds public.is_platform_admin(), a boolean wrapper around app.is_platform_admin(); grants execution only to authenticated users. Depends on the internal helper and profile/admin role model. | No row changes. | Low–medium: verify SECURITY DEFINER owner and grants. |
| 0042 | Replaces INSERT policies on feedback, feature_requests, and bug_reports with authenticated-only self-owned checks; adds a SECURITY DEFINER trigger function serializing each user's inserts and enforcing a combined limit of 10 per rolling 24 hours. Depends on the three tables and user_id/created_at from 0011, auth.uid(), and PostgreSQL advisory locks. | No existing feedback rows are changed or deleted. New anonymous direct table inserts are rejected. | Medium: user-visible authorization change; concurrency is guarded in code but not directly stress-tested by the migration test. Counting queries have no obvious supporting (user_id, created_at) indexes in 0011. |
| 0043 | Adds a Storage INSERT policy for photo memories under {family_id}/memories/{memory_id}.*; binds object path to a matching memory row and creator; limits MIME types and size to 10 MiB. Depends on family_memories from 0009, family-media bucket from 0013, and object authorization from 0026. | No existing object or memory rows are changed. | Medium: requires metadata row before upload and exact path conventions. |
| 0044 | Adds public.get_admin_metrics(), returning aggregate counts for profiles, families, active subscriptions, and non-free active subscriptions; checks app.is_platform_admin() inside a SECURITY DEFINER function. Depends on profiles/families and subscription schema from 0002/0003/0012. | No row changes. | Medium: aggregate information is privileged; verify function owner, grants, status and plan_code constraints. |
| 0045 | Adds audio/webm to the family-media bucket MIME allow-list; replaces the memory upload policy so photo, video, and audio rows have matching MIME types and per-type byte limits. Depends on 0043, bucket from 0013, and memory columns from 0009. | Updates one bucket configuration row; does not delete or rewrite Storage objects or memory rows. | Medium: UPDATE assumes allowed_mime_types is non-NULL. If NULL, NOT ('audio/webm' = ANY(NULL)) evaluates to NULL and the row is not updated. |
| 0046 | Replaces album/memory UPDATE and DELETE policies so active membership is required alongside creator/admin checks; adds triggers preventing creator reassignment, media-type changes, replacement of an already-linked object path, and invalid note/path combinations. Depends on 0009, 0021's immutable family-scope trigger, 0027's membership-aware policy model, and family membership helpers. | No existing rows are rewritten. Records violating new invariants may become impossible to update until corrected. | Medium–high: authorization and mutation behavior changes. |
| 0047 | Adds a trigger validating Council media MIME type, duration (0–120 seconds), and maximum six media rows per post; replaces family_media_insert so upload requires matching post_media metadata, parent post, family, MIME type, active membership, author/admin authorization, and per-type size cap. Depends on post_media/family_posts from 0004, Storage bucket from 0013, object-path logic from 0026, and family-scope/membership guards from 0021/0027. | No existing post, media metadata, or Storage objects are changed. | High: integration-sensitive; composer must insert metadata before Storage upload and all metadata must match. |

### Detailed findings

#### 0040 — duplicate index and settings policies

- 0003 creates family_invitations_one_pending on (family_id, email) where status='pending'.
- 0028 creates family_invitations_one_pending_per_email with the same columns and predicate, after revoking older duplicate pending invitations. 0040 drops only that later duplicate.
- The migration test asserts the original index remains and the duplicate is absent.
- The new authenticated policy allows the public payments_enabled row or platform admins; the anon policy exposes only payments_enabled. This consolidates the behavior introduced by 0032/0034.
- **Gate:** inspect pg_indexes on the target and confirm the surviving index has the expected uniqueness/predicate. Confirm anon SELECT grant from 0033 remains and RLS is enabled.

#### 0041 — admin status RPC

- The wrapper is SECURITY DEFINER, calls the internal helper schema-qualified, and fixes search_path to public.
- PUBLIC and anon execution are revoked; authenticated execution is granted.
- The pgTAP test checks grants and regular-user/admin/unauthenticated outcomes.
- **Gate:** inspect function owner, prosecdef, ACL, and underlying app.is_platform_admin() definition. Confirm a regular authenticated user receives false and anon cannot execute.

#### 0042 — feedback policy and rate limit

- This migration removes direct anonymous inserts from all three feedback tables. It rejects null auth.uid() and mismatched new.user_id inside the trigger.
- The per-user advisory transaction lock serializes submissions across all three tables before counting the previous 24 hours.
- Existing rows remain intact. Users who reach the limit receive feedback_rate_limit_exceeded.
- **Performance concern:** 0011 does not visibly create composite indexes on (user_id, created_at) for these three count queries. Test query plans and representative table volumes in staging.
- **Coverage gap:** the migration test verifies the 10th/11th sequential submission and spoofed/anon rejection, but does not demonstrate concurrent attempts at the limit.
- **Scope interaction:** 0048 exists in the repository and later changes this trigger to accept a null-user insert only from the service-role Edge Function after a separate IP-hash limit. That behavior is not part of this batch.

#### 0043 and 0045 — Memory Vault media Storage

- The current features/memories/api.ts flow inserts a memory row, links the first storage path, and then uploads the object. This matches the metadata-first policy.
- 0043 allows photo-only uploads; 0045 expands to video/audio and uses 10 MiB / 50 MiB / 15 MiB caps.
- The policy requires a matching memory row whose storage_path, family_id, created_by, and media_type match the Storage request. Existing Storage SELECT/DELETE policies from 0026 remain separate.
- **Gate:** compare deployed storage.buckets.allowed_mime_types and file_size_limit with 0013; verify no NULL MIME allow-lists; test photo, MP4/QuickTime, M4A/WebM/MP3/WAV, wrong-family path, wrong MIME, missing size, zero-byte and over-limit cases.
- Verify failure cleanup so no orphaned metadata or objects remain.

#### 0046 — memory/album tenant integrity

- 0021 already installs app.prevent_family_scope_change() on family_albums and family_memories, preventing a row moving to another family, including when a user belongs to both families.
- 0046 adds creator immutability to both tables and media-type/storage-path immutability to memories. It permits the initial NULL-to-valid storage path link used by the app, then prevents later replacement.
- A former member cannot mutate or delete their previously created album/memory solely because created_by still points to them.
- The pgTAP test covers active-member edits, family reassignment, creator/media/path tampering, cross-family album assignment, and former-member no-op update/delete behavior.
- **Gate:** inventory any existing non-null memory storage_path that does not match {family_id}/memories/{id}.%; such records may become unmodifiable. Verify no legitimate client workflow edits media_type or replaces a linked path.

#### 0047 — Family Council media

- The current features/council/api.ts uploadPostMedia flow inserts post_media metadata before uploading to Storage, matching the migration's requirement.
- 0026's post_media_validate trigger checks post/family/path consistency; 0021 keeps family scope immutable; 0047 adds MIME/duration/count constraints.
- The new Storage policy is separate from family_media_memory_insert; it replaces only family_media_insert. This preserves the dedicated memory upload policy.
- **Gate:** test post author and family admin, regular non-author member, revoked member, wrong-family path, missing metadata row, MIME mismatch, 10/50/15 MiB boundaries, duration 120/121 seconds, and 6/7 attachments. Test partial multi-file upload and cleanup.
- A Council Storage upload without a corresponding post_media row now fails. The inspected client inserts metadata first, but the complete mobile/web upload flow still needs a staging smoke test.

## 3. Existing pgTAP coverage — source inspection only

The repository contains dedicated tests for all eight migrations:

| Test file | Source-level scenarios present | Executed in this review? |
|---|---|---|
| 0040_security_advisor_cleanup.test.sql | Original/duplicate index; anon/authenticated settings policies. | No |
| 0041_admin_authorization_rpc.test.sql | Execute grants; regular user, admin, unauthenticated outcomes. | No |
| 0042_feedback_rate_limit.test.sql | Anonymous/spoofed inserts rejected; 10 combined submissions allowed; 11th rejected. | No |
| 0043_memory_media_upload_policy.test.sql | Own-family upload, cross-family path denial, MIME/size/metadata rejection, read/delete isolation. | No |
| 0044_admin_platform_metrics.test.sql | RPC ACLs; regular-user/anon denial; admin aggregate counts. | No |
| 0045_memory_media_video_audio.test.sql | Video/audio MIME/size acceptance and rejection, bucket WebM setting. | No |
| 0046_family_memory_tenant_integrity.test.sql | Active-member edit; family/creator/media/path guards; former-member mutation denial. | No |
| 0047_council_media_upload_limits.test.sql | MIME/duration/six-item constraints; upload size limits; metadata-bound upload; revoked-member denial. | No |

These tests were read from the repository but **were not run in this review**. Their existence is not evidence that they pass on this commit or a restored production-like database.

## 4. Backup and staged-apply plan

### A. Before touching any database

- [ ] Confirm target project and migration history. Current read-only result: hosted history ends at 0039.
- [ ] Take a fresh managed Supabase backup/PITR restore point and record its timestamp.
- [ ] Produce a schema-only dump and protected data backup through the approved secure operator workflow. Keep dumps outside Git and restrict access.
- [ ] Separately inventory and back up private Storage bucket configuration and object bytes. A Postgres dump alone does not back up binary objects stored by Supabase Storage.
- [ ] Record row counts for family_invitations, feedback, feature_requests, bug_reports, family_albums, family_memories, family_posts, and post_media; record bucket MIME allow-list and file-size limit.
- [ ] Verify payments_enabled remains false. Do not enable payments.
- [ ] Confirm external push/email delivery remains disabled.

### B. Local disposable Supabase first

1. Rebuild the database at the exact 0039 baseline using the repository's documented test setup. Never point local test commands at the hosted project.
2. Run the existing baseline pgTAP suite before applying the batch.
3. Apply exactly one migration at a time in numeric order: 0040, then 0041, through 0047.
4. After each migration, run its dedicated pgTAP file and inspect resulting indexes, policies, functions, triggers, and bucket settings.
5. After 0047, run the full database suite and app CI (typecheck, unit tests, web export smoke test, Deno typecheck). Record exact run URLs/logs and commit SHA.
6. Run client integration tests for memory and Council upload flows, including failures and cleanup.

### C. Staging / production-like restore

1. Restore the pre-migration backup into an isolated staging project, or use an equivalent production-like clone with private data protected.
2. Apply 0040–0047 one at a time, checking migration history after each.
3. Repeat pgTAP and real client smoke tests using disposable accounts from two separate families.
4. Validate Family A cannot read, sign, upload, replace, or delete Family B's objects; test former-member revocation.
5. Check Database and Storage logs for RLS failures, policy errors, slow feedback counts, and orphan cleanup failures.
6. Stop if any test fails or actual bucket MIME configuration differs from the assumptions above.

### D. Hosted rollout — owner-operated only

The assistant will not apply hosted migrations. After review and approval, the owner may:

- [ ] Take/verify the final backup and Storage object backup.
- [ ] Apply only reviewed migrations 0040–0047, one at a time, in order.
- [ ] Confirm each version appears in migration history before proceeding.
- [ ] Run post-deploy SQL verification and app smoke tests after each relevant group.
- [ ] Keep payments disabled and external push/email delivery disabled.
- [ ] Stop immediately on any mismatch; do not jump ahead.
- [ ] Decide separately whether migration 0048 belongs in a later batch.

## 5. Rollback and recovery notes

**Preferred response to a failed policy/trigger rollout is usually a forward fix.** These are recovery considerations, not pre-approved rollback scripts. Restore in reverse order and assess writes made since deployment.

| Migration | Recovery action if necessary | Data-loss / security caveat |
|---|---|---|
| 0047 | Drop post_media_upload_metadata_guard and restore the prior family_media_insert policy from 0027. | No media rows are deleted. Restoring the old policy removes metadata/MIME/size binding and is a security downgrade; prefer a forward correction. |
| 0046 | Drop the two tenant-guard triggers and restore the 0027 album/memory policies if required. | No rows are deleted. Removing guards permits creator/media/path mutation again; removing membership checks can restore former-member access. |
| 0045 | Restore the 0043 photo-only memory policy and remove audio/webm from the bucket allow-list only after checking no object/client depends on it. | No objects are deleted. Removing WebM while 0047 is active can break Council audio uploads; roll back 0047 first. |
| 0044 | Drop public.get_admin_metrics() after confirming no deployed client depends on it. | No data loss; admin metrics RPC becomes unavailable. |
| 0043 | Drop family_media_memory_insert. | No data loss, but new memory media uploads stop unless an alternate reviewed policy is installed. |
| 0042 | Drop the three rate-limit triggers and function; restore pre-0042 INSERT policies from 0011 only if explicitly approved. | No existing rows are deleted. Restoring 0011 policies re-allows direct anonymous inserts and removes the rate limit; security downgrade. |
| 0041 | Drop public.is_platform_admin() after checking client dependencies. | No data loss; admin-status RPC becomes unavailable. |
| 0040 | Restore prior settings policies from 0032/0034; recreate the duplicate invitation index only if exact schema rollback is required and its definition is confirmed. | No row data loss. Duplicate index is redundant with 0003's original unique index and adds write/storage overhead. |

Before rollback, compare current policy/function definitions to the exact source migration, inspect writes since deployment, and verify backup restore in staging. Do not drop/recreate policies by name alone without checking their current definitions.

## 6. Approval gates / checklist

- [ ] Owner confirms whether 0048 is intentionally excluded.
- [ ] Owner reviews and accepts 0042 authenticated-only direct-insert behavior, with 0048 treated as a separate feedback design.
- [ ] Local baseline at 0039 is reproducible.
- [ ] Each migration 0040–0047 applies cleanly to the disposable local database in order.
- [ ] All eight dedicated pgTAP tests pass; full database suite passes.
- [ ] App CI passes on the exact PR commit.
- [ ] Memory photo/video/audio upload and cleanup pass in staging.
- [ ] Council author/admin, non-author, revoked-member, size/duration/count, and partial-upload cases pass in staging.
- [ ] Cross-family read/sign/upload/delete checks pass for relational rows and Storage objects.
- [ ] Backup and Storage object restore are verified, not merely created.
- [ ] Hosted application is performed by the owner only, after approval; assistant does not execute it.

## 7. Review limitations

- Static review of repository SQL, tests, client upload code, and read-only hosted migration-history listing only.
- No pgTAP suite, CI workflow, real-account journey, or staging upload was executed.
- No production schema, row, Storage object, secret, API key, credential, payment setting, or external delivery setting was modified.
- This report does not approve deployment; it provides review gates for the owner before manual hosted rollout.
