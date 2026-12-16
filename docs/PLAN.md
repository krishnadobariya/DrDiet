# Build Plan (Phases 1–12)

> **Status**: Waiting for your approval.  
> **Rule**: We build one phase at a time. At the end of every phase, we run lint, type checks, tests, and build before moving on.

---

## Phase 1: Project Setup
- Set up Next.js 16 with TypeScript, App Router, Tailwind v4, and the `src/` folders.
- Set up Supabase connections (browser, server, and admin) and `src/proxy.ts` for login sessions.
- Add `.env.example`, money helpers (paise), India time helpers, error handling, structured logs, clean base layouts, Vitest, Playwright, and CI checks.
- Add one small example showing `View → Controller → Service → Model`.

## Phase 2: Database & Security Rules
- Create all database tables, rules, indexes, and safe multi-step functions (`docs/DATABASE.md`).
- Turn on Row Level Security (RLS) on every table and add the audit log.
- Add demo test data (1 outlet, PIN codes, dispatch times, sample meals, allergens, proposed price bands, and 1 test user per role).
- Run security tests proving Customer A cannot see Customer B's data (**AC-21**) and blocked staff actions are logged (**AC-22**).

## Phase 3: Login, Roles & Customer Profile
- Add Supabase login using **Email OTP (DEMO)** (easy to swap later).
- Add logout, session refresh, and server-side role/outlet checks.
- Build customer profile, saved addresses, goals, diet preferences, allergies, and the nutrition disclaimer.

## Phase 4: Meals & Recommendations
- Build Admin screens to add/edit/archive meals, categories, ingredients, nutrition, allergens, photos, and availability.
- Build customer meal catalogue and meal detail pages.
- Build the meal recommendation engine: **remove allergens and hard restrictions first**, then rank the rest by goal/preferences. Show safe swap options and a clear message if no meal fits.
- Test **AC-04** (allergen meals are never shown or swapped).

## Phase 5: Plan Builder & Pricing
- Build the step-by-step plan builder: goal, preferences, meals/day, weekdays, actual delivery dates, meal choices, address, PIN code check, and separate vs consolidated delivery.
- Calculate prices on the server using actual delivery dates, volume price bands, and one coupon.
- Build Admin screens to manage price bands and coupons.
- Test **AC-01**, **AC-02**, and every price band boundary (`14/15`, `29/30`, `59/60`, `89/90`).

## Phase 6: Checkout & Payment
- Build the checkout summary page and re-check everything on the server before payment.
- Add the payment interface with a **DEMO mock** (test success, failure, pending, duplicate, and timeout) + signed webhook.
- Activate subscriptions only after verified payment, save the price snapshot, add meal credits, and issue receipts.
- Include the one-time **₹99 trial meal**.
- Test **AC-03** (later price changes don't affect paid plans), **AC-07** (pending/failed payment stays inactive), and **AC-08** (duplicate webhook activates once).

## Phase 7: Customer Dashboard, Weekly Planner & Plan Changes
- Build the customer dashboard (active plan, meals left, today's meals, upcoming deliveries, wallet, payments, support).
- Build the weekly planner where customers can swap meals up to **6 hours before dispatch time**.
- Add pause, skip, resume (using **DEMO** limits until approved), manual renewal default, and optional auto-renew consent.
- Capture upgrade/downgrade requests (without automatic price proration until approved).
- Test **AC-05**, **AC-06** (6-hour lock), and **AC-09** (no auto-charge without consent).

## Phase 8: Cancellation & Wallet
- Build the cancellation request screen showing used meals, locked meals, eligible unused meals, the **₹200** fee, and estimated wallet credit.
- Build the Admin approval screen (approve, reject, waive fee with reason, adjust credit with reason).
- Build the append-only wallet ledger and wallet use at checkout.
- Test **AC-10** to **AC-14** (including `₹5,999 / 30` math and blocking double-approval at the same time).

## Phase 9: Daily Orders & Kitchen Screens
- Build the protected daily job that creates kitchen orders without duplicates.
- Enforce valid order status steps (`scheduled` → `confirmed` → `locked` → `in_preparation` → `prepared` → `dispatched` → `delivered`).
- Build kitchen screens: daily cooking totals, prep queue, allergy warnings, ready-for-dispatch list, and consolidated packing list.
- Add a POS interface with a **DEMO mock** for Petpooja.
- Test **AC-15**.

## Phase 10: Delivery & Pidge Integration
- Build delivery groups (separate or consolidated) and the delivery interface with a **DEMO mock** for Pidge.
- Support idempotent booking, checking timed-out bookings before retrying, signed webhooks, event timeline, exceptions, and manual delivery fallback.
- Keep automated consolidated booking turned **OFF** behind a feature flag until Pidge confirms support.
- Test **AC-16** to **AC-20** and **AC-23**.

## Phase 11: Admin Dashboard, Reports, Support & Alerts
- Build the Admin overview dashboard with clear KPI definitions.
- Build customer & subscription management, finance/wallet review, support tickets, settings, audit log viewer, and CSV exports.
- Add in-app notifications (no duplicates) with other channels (email/SMS/WhatsApp) marked as **DEMO**.
- Test **AC-24** (audit log on critical changes).

## Phase 12: Security Check & Launch Readiness
- Review all security rules (RLS, user isolation, role checks, webhook signatures, rate limits, hidden secrets).
- Run all **AC-01** to **AC-24** tests plus full end-to-end browser tests for customer and admin flows.
- Check mobile layout and accessibility.
- Write `docs/DEPLOYMENT.md` and `docs/RELEASE_CHECKLIST.md`, and list everything still mocked or pending.
