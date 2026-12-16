# Dr Diet Subscription Platform: Project Rules

## Source of truth
- `docs/PRD.pdf` (v1.1) defines all behaviour. Read the relevant sections before coding.
- `docs/DESIGN.md` defines brand and UI. `docs/PIDGE_PRD.pdf` defines delivery details.
  If either is missing, say so. Use neutral design tokens and a mock delivery provider.
- PRD labels: Confirmed = build as written. Proposed = make configurable. Pending = never guess.
  For a Pending item, add a setting marked DEMO, log it in `docs/OPEN_QUESTIONS.md`, and keep it disabled in production.
- If these rules and the PRD conflict, stop and ask.

## Stack (fixed)
- Next.js 16.x (latest patched), App Router, for BOTH frontend and backend. No separate backend server.
- TypeScript strict mode. No `any`.
- Tailwind CSS v4.
- Supabase: PostgreSQL, Auth, Storage, RLS. Packages: `@supabase/supabase-js`, `@supabase/ssr`.
- Keys: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (browser) and `SUPABASE_SECRET_KEY` (server only). Do not use legacy anon/service_role keys.
- Use `src/proxy.ts`, not `middleware.ts`.
- Zod for validation, Vitest for unit/integration tests, Playwright for end-to-end.
- Check current official docs before using a library API.
- Out of scope: native apps, rider app, AI medical advice.

## Architecture: MVC + services
Request flow: View -> route handler / server action -> Controller -> Service -> Model -> Supabase

```
src/
  app/            routes only: (public) (auth) (customer) (admin) api/
  views/          VIEW: page-level UI per feature
  components/     VIEW: shared UI
  controllers/    CONTROLLER: authenticate, authorise, validate, call service, shape response
  services/       business rules (pricing, entitlement, wallet, orders...)
  models/         MODEL: types, Zod schemas, repositories (only place that queries the DB)
  integrations/   payment/ delivery/ pos/ notification/ (interface + mock + real adapter)
  lib/            supabase clients, auth, money, time, config, logger
supabase/         migrations/ seed.sql
tests/            unit/ integration/ e2e/
```
- Views never query the database or hold business rules.
- `route.ts` and server actions stay thin and only call controllers.
- Services do not import React or Next.js request objects.
- Server-only modules import `server-only`.

## Non-negotiable business rules
1. Money is stored as integer paise, currency INR. Never use floats for money.
2. Timezone is Asia/Kolkata. Store `timestamptz`.
3. Price, coupon, wallet, entitlement, cancellation and permission logic run on the server only.
4. Total meals = actual scheduled delivery dates x meals per day.
5. Volume pricing: one band rate applies to ALL meals (not marginal). Bands live in the DB with effective dates.
   Proposed, not approved: 1-14 = 260, 15-29 = 240, 30-59 = 230, 60-89 = 220, 90+ = 200 (INR per meal).
6. Final = base - coupon - wallet + approved taxes/charges. Add no tax or delivery fee unless configured.
7. One coupon per checkout. Reserve usage atomically.
8. Save a pricing snapshot on every purchase. Later price changes never alter paid subscriptions.
9. Allergens and hard restrictions are filtered FIRST, in recommendations and swaps. Never substitute an incompatible meal.
10. Meals lock at or after 6 hours before DISPATCH time. Check on the server at request time; do not rely on a cron job.
11. Activate only after server-verified payment. A browser redirect is not proof.
12. Cancellation needs Admin approval. Credit = eligible unused value - 200 INR, minimum 0, to wallet only.
    Effective rate = paid meal value / meals, rounded to paise BEFORE multiplying.
    Test: 5,999 / 30 meals, 20 unused = 3,999.40 value, 3,799.40 credit.
    Meals inside cutoff, prepared or dispatched are not eligible.
13. Wallet is an append-only ledger. No editable balance field, no negative balance.
14. Subscription (entitlement) and fulfilment order (daily obligation) are separate tables.
15. Payment, activation, entitlement, wallet, order generation and booking are idempotent (unique keys in DB).
16. Order states: scheduled, confirmed, locked, in_preparation, prepared, dispatched, delivered, skipped, cancelled, failed_delivery. Block invalid transitions.
17. Never mark delivered without a confirmed provider event or an audited manual action.

## Database and security
- Every schema change is a SQL migration. Never edit an applied migration.
- Every table: RLS enabled, explicit GRANTs, and tests proving customer A cannot read customer B.
- Multi-table money or entitlement writes use a Postgres function (RPC) so they are one transaction. Revoke its execute right from anon and authenticated.
- The secret key bypasses RLS: use it only in server code, after the controller has authorised the user.
- Staff roles live in a server-controlled table, never in user-editable metadata.
- Roles: customer, support, operations, kitchen, finance, dispatch, business_admin, super_admin. Scope staff by outlet.
- Audit sensitive actions: actor, time, reason, before and after.
- Verify webhook signatures. Deduplicate events. Never let delivery status move backwards.
- No secrets in Git or logs. Keep `.env.example` updated.
- Before a timed-out booking is retried, reconcile it with the provider.

## Integrations
Razorpay, Pidge and Petpooja are unconfirmed. Do not invent their endpoints or fields.
Build an interface and a clearly labelled mock first. Show "DEMO" in the UI when a mock is active.
Production startup must fail if a mock payment or delivery adapter is enabled.

## UI
Mobile first, WCAG 2.1 AA where practical. Every page has loading, empty and error states.
Every blocked state says why and what to do next.

## How to work
- One phase at a time. Show a short plan and wait for approval before coding.
- Do not build later phases early.
- Finish each phase with: lint, type check, tests and build passing; then a summary of files changed, how to test, and open questions.
- Never say something works without running it. Never delete data or run destructive commands without asking.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
