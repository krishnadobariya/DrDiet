# Database Plan (Tables & Security)

> **Status**: Waiting for your approval before we create the database.  
> **Source**: Covers every data area in `docs/PRD.pdf` Section 26.

---

## 1. Simple Rules for All Tables

- **Unique IDs**: Every table uses a random internal `uuid` as its main ID. External IDs (from Razorpay or Pidge) are stored separately.
- **Money in Paise**: All prices, fees, and wallet amounts are whole numbers in **paise** (`₹260` = `26000`). No decimals/floats.
- **Dates & Times**: Always saved with timezone (`timestamptz`) in India time (`Asia/Kolkata`).
- **History Is Never Erased**: Wallet entries, meal credit changes, order status history, price snapshots, and admin audit logs can only be **added**, never edited or deleted.

---

## 2. All Tables by Area

### A. Users, Staff & Addresses (Identity)
- **`customers`**: Customer account ID, name, email, phone, and active/suspended status.
- **`customer_profiles`**: Selected goal, diet type, spice level, optional body info, and nutrition disclaimer acceptance date.
- **`addresses`**: Saved delivery addresses (name, phone, street, PIN code, landmark, instructions).
- **`roles` & `permissions` & `role_permissions`**: List of the 8 roles and what each role is allowed to do.
- **`staff_users` & `staff_outlet_assignments`**: Which staff member has which role and which kitchen outlet(s) they can access.

### B. Food Preferences & Allergies (Personalisation)
- **`nutrition_goals`**: Weight loss, weight gain, muscle building, general fitness.
- **`dietary_preferences`**: Veg, non-veg, egg-inclusive, etc.
- **`allergens` & `ingredients`**: Master list of allergens and ingredients.
- **`customer_allergens` & `customer_ingredient_restrictions`**: Allergies and hard restrictions (these meals are **always blocked**).
- **`customer_preferences`**: Preferred cuisines, liked ingredients, and disliked ingredients (used for sorting recommendations).

### C. Meal Menu & Nutrition (Catalogue)
- **`meal_categories` & `cuisines`**: Breakfast, lunch, dinner, snacks, and cuisines.
- **`meals`**: Name, description, photos, diet type, spice level, prep time, and status (`draft`, `active`, `archived`).
- **`meal_nutrition`**: Calories, protein, carbs, fat, fiber.
- **`meal_ingredients`, `meal_allergens`, `meal_tags`, `meal_tag_map`**: Links meals to ingredients, allergens, and tags.
- **`meal_availability` & `menu_schedules`**: Which meals are available at which outlet, on which dates, and daily stock limits.
- **`goal_meal_mappings` & `meal_compatibilities`**: Helps rank meals for each goal and lists safe swap options.

### D. Subscriptions & Meal Credits (Subscription)
- **`subscription_plans`**: Trial meal (`₹99`) and older grandfathered plans.
- **`pricing_bands`**: Volume price slabs with start/end dates (Proposed: `1–14 = ₹260`, `15–29 = ₹240`, `30–59 = ₹230`, `60–89 = ₹220`, `90+ = ₹200`).
- **`subscriptions`**: Customer's plan, outlet, address, goal, delivery mode (`separate` or `consolidated`), meals/day, weekdays, total meals bought, meals left, status, and auto-renew choice.
- **`subscription_pricing_snapshots`**: Frozen copy of the exact price, band, coupon, wallet used, and final amount paid. Future price changes never affect paid plans.
- **`subscription_entitlement_ledger`**: Log of every meal credit added or used (bought, used, skipped, paused, cancelled).
- **`subscription_schedules`**: Planned delivery dates and meal slots.
- **`subscription_renewals` & `subscription_pause_skip_records`**: Tracks renewals, pauses, skips, resumes, and upgrade/downgrade requests.

### E. Kitchen & Daily Orders (Fulfilment)
- **`meal_orders`**: One row per meal to cook/deliver on a specific date. Has a unique lock so the same meal slot is never created twice, plus a `version` number so two edits don't overwrite each other.
  - States: `scheduled` → `confirmed` → `locked` → `in_preparation` → `prepared` → `dispatched` → `delivered` (or `skipped`, `cancelled`, `failed_delivery`).
- **`meal_selections`**: Frozen copy of the chosen meal, its nutrition, and allergens for that order.
- **`order_status_events`**: History of every status change.
- **`kitchen_batches` & `dispatch_batches`**: Groups orders for kitchen cooking and dispatch.

### F. Delivery & Pidge Tracking (Delivery)
- **`delivery_groups` & `delivery_group_items`**: Groups one meal (separate) or multiple meals for the same customer/date (consolidated) while keeping track of every individual meal.
- **`delivery_bookings`**: Stores the Pidge (or DEMO/manual) booking ID, rider name/phone, tracking link, and status.
- **`delivery_events` & `provider_mappings`**: Stores incoming delivery updates, ignores duplicates, and stops status from going backwards.
- **`delivery_exceptions`**: Logs failed deliveries or problems for Operations to fix.

### G. Payments, Coupons, Wallet & Cancellations (Finance)
- **`checkouts` & `payment_attempts` & `payments`**: Tracks checkout attempts, gateway references, and final verified payments with receipt numbers.
- **`coupons` & `coupon_redemptions`**: Coupon rules, usage limits, and one-coupon-per-checkout lock.
- **`wallets` & `wallet_transactions`**: Append-only wallet ledger (credits and debits). No editable balance field, and balance can never go below `₹0`.
- **`cancellation_requests`**: Tracks customer cancel requests, unused meal calculation, `₹200` fee, fee waivers, and Admin approval/rejection. Prevents duplicate requests or double approval.
- **`payment_reversals`**: Tracks refunds for duplicate payment errors.

### H. Support, Notifications & Reviews (Support & Comms)
- **`support_tickets` & `support_messages`**: Customer help tickets and replies (staff internal notes are hidden from customers).
- **`notifications` & `notification_attempts`**: In-app alerts and message delivery logs (prevents duplicate alerts).
- **`customer_reviews`**: Meal ratings and comments linked to delivered orders.

### I. Kitchens, Zones, Settings & Audit (Governance)
- **`outlets`**: Kitchen locations.
- **`service_zones`**: Serviceable PIN codes and allowed weekdays per outlet.
- **`dispatch_schedules`**: Dispatch times per outlet and meal slot (used to calculate the 6-hour lock time).
- **`business_settings`**: Configurable rules (including `DEMO` settings for pending rules).
- **`webhook_events`**: Saves incoming webhook IDs so the same webhook is never processed twice.
- **`audit_logs`**: Permanent log of who changed what, when, and why.

---

## 3. Safe Multi-Step Database Actions (RPCs)

When money, meal credits, or cancellations change across multiple tables at once, the database runs an all-or-nothing function:
1. **Activate subscription after payment**: Marks payment paid, uses coupon, debits wallet, creates subscription, saves price snapshot, and adds meal credits together.
2. **Wallet credit/debit**: Locks the wallet row, checks that balance won't go below `₹0`, and adds one ledger entry.
3. **Approve cancellation**: Locks the request so two admins cannot approve it twice, cancels future eligible meals, and adds the wallet credit once.
4. **Create daily orders**: Safely creates daily orders without duplicates.

---

## 4. Data Privacy & Access Rules (RLS)

- **Every table** has Row Level Security (RLS) turned on.
- **Customers** can only see and edit their **own** profile, addresses, subscriptions, orders, deliveries, wallet, payments, and support tickets.
- **Automated Tests (Phase 2)** will prove:
  - **AC-21**: Customer A cannot view Customer B's delivery or order data.
  - **AC-22**: A staff member without permission cannot edit a wallet or change roles, and the blocked attempt is recorded in `audit_logs`.
