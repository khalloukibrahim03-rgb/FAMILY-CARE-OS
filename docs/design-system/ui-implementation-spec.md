# FamilyCare UI implementation specification

Approved direction: Premium personality, persistent bottom navigation, light and dark appearances. The product name is FamilyCare.

## Existing route inventory (verified)
Protected routes include:
- `/` — dashboard
- `/family` — family member list backed by `useFamilyMembersQuery`
- `/invitations` — invitation management for family owners/admins
- `/parent` — parent/care experience
- `/tasks` and `/tasks/new`
- `/memories` and `/memories-new`
- `/council` and `/council/new-post`
- `/calendar` and `/calendar-new`
- `/appointments` and `/appointments-new`
- `/medications` and `/medications-new`
- `/notifications`, `/settings`, `/feedback`
- `/admin` (root-level route; access behavior remains as implemented)
The protected group resolves the existing session and family-membership guard before rendering the bottom-tab navigator. Existing route paths and invite/recovery deep-link handling remain intact.

## Navigation contract
Five primary destinations: Home, Family, Tasks, Memories, More.
- Home maps to the existing dashboard route.
- Family maps to the member list; owners/admins also get an invitation-management action.
- Tasks maps to the existing task list.
- Memories maps to the existing memories list.
- More links to the existing secondary care, calendar, appointments, medications, council, notifications, settings and feedback routes; invitation management is shown only to owners/admins.
- Preserve every existing URL/deep link. Secondary routes remain registered but are hidden from the tab bar; create/composer routes hide the tab bar while active.
- The original session and family-membership guard remains ahead of the tab navigator. Route-level authorization and Supabase RLS remain authoritative.

## Screen quality contracts
### Home
Keep existing data hooks and permission-gated check-ins/requests. Present greeting/family context, today's check-in, pending tasks, care requests and recent family posts using real data only. Preserve loading, retry and error states.

### Tasks
Keep existing task query, assignment, recurrence and completion behavior. Do not introduce unsupported filters or duplicate queries. Provide loading, empty, overdue and completed states.

### Memories
Keep existing media selection, upload, storage and persistence flow. Show progress and actionable failures. Never show success before both storage and database persistence succeed. Preserve selected media on recoverable failures.

### More
Create a clear hub linking only to existing routes: care/parent, calendar, appointments, medications, council, notifications, settings, feedback and export if present. Destructive actions remain separated and confirmed.

### Family
Use the verified family-member query and show member identity/role. The invitation screen reuses the existing invitation API and token/link format, and the UI gates create/revoke controls to owners/admins. Do not change token generation, expiry, database policies or RLS as part of visual work.

## Shared UI component contracts
- Screen: safe-area-aware, semantic background, optional horizontal padding, RTL-aware.
- AppText: semantic typography variants, system font scaling, readable Arabic fallback.
- Button: primary/secondary/ghost/danger; disabled/loading feedback; minimum 48pt touch target.
- Input: label, helper/error, focus state, semantic surfaces and accessible label.
- Skeleton: semantic muted surface.
- Empty/error states: clear message and relevant retry/action; no inert controls.

## Appearance and localization
- Resolve light/dark from the device appearance until an explicit persisted user preference is implemented through the app's existing settings mechanism.
- Update status bar, screen surfaces, shared components and stack backgrounds consistently.
- Use logical start/end spacing; avoid hard-coded left/right. Mirror directional affordances only.
- Verify Arabic RTL and English LTR, large text, safe areas, small Android screens and screen readers.

## Rollout and release gates
1. Shared theme adapter and common components.
2. Guarded bottom navigation, verified Family member list, and admin-only invitation management.
3. Migrate feature screens incrementally while preserving their existing data hooks and actions.
4. Run typecheck, unit tests, Android release-config validation, Edge Function checks and Expo web-export smoke tests.
5. Finish a screen-by-screen visual and interaction review before producing a new APK.
6. Keep database, RLS, authentication flows, invitation-token generation and production data unchanged. Merge only after all CI checks are green and the UI review is complete.
