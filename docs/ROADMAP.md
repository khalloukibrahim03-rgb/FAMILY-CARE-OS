# Roadmap — 12 phases

Source: product master specification v1.0. Status is updated at the end of
each phase; acceptance criteria live in the spec (§22).

| # | Phase | Status | Notes |
|---|---|---|---|
| 1 | Architecture, repository, database, authentication | **done (live Supabase connected)** | migrations 0001–0034 applied; RLS and least-privilege Data API grants verified; generated DB types committed |
| 2 | Onboarding, family creation, invitations, permissions | **done (live schema deployed)** | 8-step onboarding; create/join via RPCs; permission editor; invite deep links; server guards deployed |
| 3 | Family Council + Parent Home | **done (pending live Supabase)** | feed (text/photo/video/voice) + reactions + comments; composer; Parent Home 3 big actions live |
| 4 | Family Dashboard + coordination engine | **done (pending live Supabase)** | dashboard hub (check-ins/requests/tasks/news); tasks list + composer; fair-share rotation pick; recurrence respawn; 0017 helper-claim policy |
| 5 | Medications + appointments | **implemented (PR review)** | medication schedules + dose confirmations; appointment planning + transport assignment; family-timezone aware; live schema is deployed |
| 6 | Smart Nudge Engine + notifications | **in progress (PR review)** | private in-app inbox; deduplicated medication/appointment reminder queue; quiet-hours deferral; five-minute Postgres Cron processor; push/email remain disabled pending provider setup |
| 7 | Memory Vault + calendar | pending | `family_albums`, `family_memories`, `family_events` ready |
| 8 | Feedback & Suggestion Center ("YOUR VOICE MATTERS ❤️") | pending | 4 feedback tables + statuses in schema |
| 9 | Subscription infrastructure (payments **disabled**) | pending | plans/subscriptions/payments seeded; flag=false |
| 10 | Administration panel | pending | `app_role='admin'` + audit_logs ready |
| 11 | Security, accessibility, testing, optimization | pending | pgTAP RLS tests in CI, rate limits, data export |
| 12 | Android / iOS release preparation | pending | EAS profiles, store assets, privacy policy, submissions |

## Cross-phase obligations

- Every phase: typecheck + tests + migrations + docs + push (see AGENTS.md).
- Privacy docs updated whenever data handling changes.
- Payments stay disabled until explicit product-owner authorization.
