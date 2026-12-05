# Decision records

Short, permanent records of why the product is built the way it is.

## ADR-0001 — Expo Router web instead of Next.js (for launch)

- **Decision:** ship the responsive web experience from the same Expo
  codebase (Expo Router + react-native-web) instead of a separate Next.js
  app.
- **Why:** one codebase = one review surface and half the cost; the spec
  allows alternatives with a strong technical reason; a separate web stack
  would duplicate auth/session/RLS wiring for zero product benefit at this
  stage. Revisit only if SEO-driven pages (marketing) become a requirement.

## ADR-0002 — StyleSheet design tokens instead of NativeWind (initially)

- **Decision:** build the design system on typed theme tokens +
  `shared/ui` components; no CSS-in-RN framework yet.
- **Why:** zero compatibility risk with SDK 58/RN 0.88, fewer moving parts
  in the critical path, and AI-authored styles stay deterministic. If
  velocity demands utility classes later, tokens map 1:1 to a Tailwind-like
  layer.

## ADR-0003 — Payments disabled by default, server-side flag

- **Decision:** `system_settings.payments_enabled = false`, surfaced to the
  client only through a read-only view; no checkout code paths execute while
  false; enabling requires the protected admin mechanism (Edge Function +
  service-role key).
- **Why:** the spec mandates the full billing architecture from day one but
  monetization only on explicit owner authorization; a client-side switch
  would be untrustworthy.

## ADR-0004 — Whole-schema-first database

- **Decision:** write all 30+ tables, RLS policies and seeds in Phase 1.
- **Why:** security and data shape are the hardest things to retrofit; UI
  phases then move fast on a stable, tested schema with generated types.

## ADR-0005 — Single Expo project (no monorepo yet)

- **Decision:** Expo app at repo root, `supabase/` beside it. A monorepo is
  introduced only when a second app (admin web, marketing site) actually
  starts.

## ADR-0006 — Privileged actions are server-side functions

- **Decision:** family creation, invitation create/accept, (later)
  notifications, webhooks and account deletion run as Postgres functions or
  Edge Functions with `security definer`/service role.
- **Why:** the client cannot be trusted; this also gives one auditable
  place per privileged flow.

## ADR-0007 — Sandbox git transport (paramiko shim)

- **Decision:** this dev sandbox has no `ssh` binary, so git talks to GitHub
  through `scripts/git_ssh.py` (paramiko), with GitHub's host keys pinned
  from their published fingerprints and a repo-scoped deploy key.
- **Why:** verifiable, least-privilege transport without installing system
  packages. Irrelevant on normal machines (plain git+ssh works).
