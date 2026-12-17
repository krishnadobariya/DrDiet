# How the App Is Built (Architecture)

> **Status**: Waiting for your approval before we start coding.  
> **Missing files**: `docs/DESIGN.md` and `docs/PIDGE_PRD.pdf` are not in `docs/` yet. Until you add them, we will use clean, simple colours/styles and a **DEMO** (fake/test) delivery service.

---

## 1. Tools We Will Use

- **Next.js 16 + TypeScript**: Runs both the website (what users see) and the server (rules, database, payments) in one project.
- **Tailwind CSS v4**: Styles the pages so they work nicely on phones, tablets, and computers.
- **Supabase**: Stores our database (PostgreSQL), handles user login, and stores meal photos.
  - Public key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`): Safe for the browser.
  - Secret key (`SUPABASE_SECRET_KEY`): Server-only. Never sent to the browser.
- **`src/proxy.ts`**: Checks user login cookies on every page visit.
- **Zod, Vitest, Playwright**: Checks that user inputs are valid and runs automated tests.
- **Money & Time**:
  - Money is always stored as whole **paise** (for example, ₹100 = `10000` paise) so there are never rounding errors.
  - Timezone is always **India time (`Asia/Kolkata`)**.

---

## 2. Folder Layout (MVC + Services)

Each folder has one clear job so the code stays clean and easy to maintain:

```text
src/
  app/            Pages and API links only (no business rules here)
    (public)/     Home page, meal list, meal details, plan builder
    (auth)/       Login, OTP check, logout
    (customer)/   Customer dashboard, weekly planner, checkout, wallet, support
    (admin)/      Staff & Admin dashboard (kitchen, delivery, finance, settings)
    api/          Webhooks (payment/delivery updates) and scheduled jobs
  views/          The screen UI for each page
  components/     Shared buttons, cards, forms, and "DEMO" warning banners
  controllers/    Checks who is logged in, checks permission, checks input, calls Services
  services/       All business rules (prices, meal recommendations, 6-hour lock, wallet)
  models/         The ONLY folder that talks to the Supabase database
  integrations/   Connects to external services (Payment, Delivery, POS, Messages)
  lib/            Helper tools (money math, India time, Supabase setup, logs)
supabase/         Database setup files (migrations) and test data (seed.sql)
tests/            Automated tests
```

---

## 3. How a Request Flows

1. **Normal Page or Button Click**:  
   `Screen (View)` → `Page/API` → `Controller` (checks login & role) → `Service` (runs business rules) → `Model` (reads/saves in database) → back to `Screen`.
2. **Checkout & Payment**:
   - Server checks the meal plan, address, coupon, wallet, and final price.
   - Server creates a **pending** payment (the subscription is **not** active yet).
   - Once payment is verified by the payment provider's server/webhook, the database activates the subscription, saves the price snapshot, adds meal credits, and creates the schedule—all in one safe step.
3. **Daily Kitchen Orders**:
   - A protected daily job creates kitchen orders for active subscriptions. It will never create duplicate orders for the same meal slot.
4. **Webhooks (Payment & Delivery Updates)**:
   - Server checks the secret signature first (rejects fake messages), ignores duplicate messages, and updates the status safely.

---

## 4. Login & Security Rules

- **Customer Login**: Uses Supabase Auth. Since the final login method (Phone OTP vs Email OTP) is not decided yet, we will start with **Email OTP** marked as **DEMO**, built so it is easy to switch later.
- **Staff Roles**: Staff roles (`support`, `operations`, `kitchen`, `finance`, `dispatch`, `business_admin`, `super_admin`) are stored in a secure database table—never in places a user can edit.
- **Outlet Access**: Kitchen, dispatch, and operations staff only see data for their assigned kitchen/outlet.
- **Audit Log**: Every important staff action (cancelling, changing prices, wallet edits, overriding locked meals) saves *who* did it, *when*, *why*, and *what changed*.

---

## 5. External Services (Payment, Delivery, POS, Messages)

Because Razorpay, Pidge, and Petpooja are not confirmed yet:
- We build a **clean plug-in interface** first, with a **DEMO** (test/fake) version for development.
- Whenever a DEMO mode is active, the screen will clearly show a **DEMO** label.
- **Safety lock**: The live production app will refuse to start if DEMO payment or DEMO delivery is turned on.
