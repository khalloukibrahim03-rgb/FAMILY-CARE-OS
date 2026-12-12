# FamilyCare UI implementation specification

Approved direction: Premium personality, persistent bottom navigation, light and dark appearances. The product name is FamilyCare.

## Existing route inventory (verified on main)
Protected routes currently include:
- `/` — dashboard
- `/parent` — parent/care experience
- `/tasks` and `/tasks/new`
- `/memories` and `/memories/new`
- `/council` and `/council/new-post`
- `/calendar` and `/calendar-new`
- `/appointments` and `/appointments-new`
- `/medications` and `/medications-new`
- `/notifications`, `/settings`, `/feedback`
- `/admin` (root-level route; access behavior must remain as implemented)
The protected group currently uses a Stack nested under auth/family resolution. Do not convert all existing routes to tabs or alter the invite/recovery deep-link handling.

## Navigation contract
Five primary destinations: Home, Family, Tasks, Memories, More.
- Home maps to the existing dashboard route.
- Tasks maps to the existing task list.
- Memories maps to the existing memories list.
- More is a new navigation hub that links to existing secondary destinations.
- Family must map to a verified family-members/membership screen. Do not relabel the current /parent care dashboard as Family without confirming its actual content and permission model. Until a member-list route is identified or built, keep Family out of the primary bar rather than misdirecting users.
- Preserve every existing URL/deep link. Detail/create routes remain stack screens and should not appear as primary tabs.
- Do not hide or expose privileged destinations based on assumptions; retain current route-level authorization.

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
Only add after verifying family-member data source, membership roles, invitation flows and permission gates. RLS remains authoritative.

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
2. More hub and bottom navigation only after verifying a true Family route.
3. Migrate feature screens incrementally.
4. Run typecheck, tests, Expo export/build and device smoke tests.
5. Keep changes in this feature branch; no DB, RLS, auth, invitation-token or production data changes in the design rollout.
6. Do not merge until CI is green and a device build is verified.
