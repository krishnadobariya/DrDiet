# Who Can Do What (Roles & Permissions)

> **Status**: Waiting for your approval (PRD item D-19).  
> **Rule**: All permissions are checked on the **server**, not just by hiding buttons on the screen.

---

## 1. Simple Rules

1. **Checked on the Server**: Every action checks the user's role in our database before running.
2. **Kitchen / Outlet Limits**: `Operations`, `Kitchen`, and `Dispatch` staff only see orders and deliveries for their assigned kitchen outlet.
3. **Reason & Audit Required**: Important actions (marked **Audit**) require the staff member to type a reason, and the system records *who*, *when*, *what changed*, and *why*.
4. **Blocked Actions Are Logged**: If someone tries an action they are not allowed to do (like editing a wallet), it is blocked and logged (**AC-22**).

---

## 2. Permission Table

- **Own** = Only their own records
- **Outlet** = Only their assigned kitchen outlet
- **Yes** = Allowed everywhere
- **Read** = View only (cannot edit)
- **No** = Blocked
- **(Audit)** = Must enter a reason; saved in audit log

| Feature / Action | Customer | Support | Operations | Kitchen | Finance | Dispatch | Business Admin | Super Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Own Profile, Allergies & Addresses** | Own | Read | Read | No | No | Delivery info only | Read | Yes (Audit) |
| **View Meal Menu & Nutrition** | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| **Add / Edit / Archive Meals & Menus** | No | No | Outlet | No | No | No | Yes (Audit) | Yes (Audit) |
| **Edit Price Bands & Coupons** | No | No | No | No | Read | No | Yes (Audit) | Yes (Audit) |
| **View Subscriptions** | Own | Yes | Outlet | No | Yes | No | Yes | Yes |
| **Pause / Skip / Resume Subscription** | Own | No | Outlet (Audit) | No | No | No | Yes (Audit) | Yes (Audit) |
| **Edit a Meal After 6-Hour Lock** | No | No | Outlet (Audit) | No | No | No | Yes (Audit) | Yes (Audit) |
| **Request Cancellation** | Own | No | No | No | No | No | No | No |
| **Approve / Reject / Waive Cancellation** | No | No | No | No | Yes (Audit) | No | Yes (Audit) | Yes (Audit) |
| **View Payments & Receipts** | Own | Read (masked) | No | No | Yes | No | Read | Yes |
| **Refund / Reverse a Payment** | No | No | No | No | Yes (Audit) | No | No | Yes (Audit) |
| **View Wallet & History** | Own | Read | No | No | Yes | No | Read | Yes |
| **Manually Add/Remove Wallet Money** | No | No | No | No | Yes (Audit) | No | No | Yes (Audit) |
| **View Kitchen Cooking Totals & Queue** | No | No | Outlet | Outlet | No | No | Yes | Yes |
| **Mark Meal Cooking / Ready** | No | No | Outlet | Outlet | No | No | No | Yes (Audit) |
| **View Deliveries & Problems** | Own | Read | Outlet | No | No | Outlet | Yes | Yes |
| **Book / Retry / Manual Delivery** | No | No | Outlet (Audit) | No | No | Outlet (Audit) | No | Yes (Audit) |
| **Support Tickets (Create / View Own)** | Own | Yes | Read | No | Read | No | Yes | Yes |
| **Support Tickets (Reply / Internal Notes)** | No | Yes | Outlet | No | No | No | Yes | Yes |
| **View Reports & Export** | No | No | Outlet | Outlet | Finance | Dispatch | Yes | Yes |
| **Manage Outlets, PIN Codes & Dispatch Times** | No | No | No | No | No | No | Yes (Audit) | Yes (Audit) |
| **Manage Staff Roles** | No | No | No | No | No | No | No | Yes (Audit) |
| **View Audit Logs** | No | No | No | No | Finance only | No | Yes | Yes |
| **Suspend / Reactivate Customer** | No | No | Yes (Audit) | No | No | No | Yes (Audit) | Yes (Audit) |
