# FamilyCare Premium Design System

Status: approved foundation
Product personality: Premium, calm, warm, spacious
Primary navigation: persistent bottom navigation
Appearance: light and dark

## Brand palette
- Forest Green: #245743
- Soft Sage: #DCE9DF
- Warm Ivory: #F8F6EF
- Charcoal: #26352D
- Terracotta: #C47C61

## Principles
1. Prioritize clarity and calm over decoration.
2. Use forest green for primary actions and selected navigation only.
3. Use semantic colors for success, warning and danger; never use brand green for every state.
4. Prefer grouped content and restrained surfaces over wrapping every row in a shadowed card.
5. Maintain minimum 48pt touch targets and preserve text scaling.
6. Support RTL and LTR without hard-coded left/right layout assumptions.
7. Keep business logic, route behavior, authorization and Supabase policies unchanged during visual refactors.

## Appearance
The light and dark semantic palettes are defined in shared/design-system.ts.
Dark mode uses deep green-charcoal surfaces, never pure black. Text and borders are independently tuned for contrast.

## Layout and type
Spacing follows a 4pt base scale. Main content uses 16pt horizontal inset. Controls target 52pt height and 48pt minimum touch size. Rounded surfaces use 12-24pt radii.
Typography is a system-font-first ramp. Montserrat is not bundled in the current dependency manifest; do not reference it until font assets and loading are added. Arabic must use a legible Arabic-capable font/fallback.

## Navigation map
- Home: dashboard
- Family: members, invitations, roles
- Tasks: task list and calendar
- Memories: photo/video/voice memories
- More: care, medications, appointments, notifications, settings, feedback, export

The bottom navigation must preserve existing route paths and permission checks. Do not remove secondary routes; expose them from More or contextual links.

## Migration policy
Migrate incrementally. Keep shared/theme.ts as the compatibility layer until screens and shared primitives are moved. Do not mass-replace screen styles in one unverified change. Each screen must pass light/dark, RTL/LTR, loading/error/empty, and primary-action checks before being marked complete.
