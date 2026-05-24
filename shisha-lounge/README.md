# Bab el Hara — Hookah Lounge POS

A fullstack point-of-sale + customer-facing site for **Bab el Hara**, a hookah lounge in Ottawa (123 Example St). Built as a single Vite/Express/Postgres app:

- A **guest-facing site** at `/` where customers browse the menu and self-order from their table — orders flow live into the staff workflow.
- A **staff app** at `/staff/*` with PIN login, table & order management, prep board, attendance, reports, inventory, and admin tools — every change pushed over WebSockets to every connected device.

```
shisha-lounge/
├── client/        # React (Vite) + Tailwind + React Router v6
├── server/        # Node + Express + pg + socket.io
├── database/      # SQL migrations (plain pg — no ORM)
└── package.json   # Root scripts to run both halves together
```

## Tech stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router v6, socket.io-client
- **Backend**: Node.js, Express, pg, socket.io, jsonwebtoken, bcryptjs, zod
- **Database**: PostgreSQL (uses the `pgcrypto` extension to seed bcrypt PIN hashes)
- **Auth**: JWT issued after PIN login (4–8 digit PIN, hashed with bcrypt)

## Features

### For guests (no login)
- `/` — landing page with hours, address, reviews, and a "Things to do" section (15+ card games, Ludo, chess, dice, live soccer, DJ nights, patio)
- `/menu` — full menu, prices, shisha flag, category groupings, hero photo
- `/order` — pick your table, browse menu, build a cart, send your order to the kitchen/bar live
- `/order/confirmed` — order confirmation screen
- "Staff sign-in" button in the header on every page

### For floor staff (PIN login → /staff)
- **Tables** grid — live, color-coded by status
- **Table detail** — open tab, add items, advance status, close & collect, void
- **Prep Board** — live queue filterable by Hookah / Bar / All
- **My Dashboard** — your tabs, your revenue, your shift history; one-click clock in/out

### For managers and admins (→ /admin)
A separate sidebar-driven management dashboard:
- **Dashboard** — employee count, on-shift count, low-stock count, today's revenue & expenses, upcoming reservations, last-7-days revenue bar chart
- **Employees** — list with photos, full HR profile (email, phone, address, hire date, hourly rate, emergency contact, status), photo upload, document uploads (ID, contract, health cert)
- **Attendance** — currently-on-shift list + history per employee
- **Leaves** — submit, approve, reject leave requests
- **Inventory** — full stockable-items management, "Need to reorder" list, manual restock/adjust, per-item movement history
- **Suppliers** — CRUD
- **Customers** — loyalty CRM with search
- **Reservations** — by date, with table assignment
- **Expenses** — by month + category, with rolling total
- **Reports** — revenue line chart, top items bar chart, employee performance table

## Prerequisites

- Node 18 or newer
- PostgreSQL 14 or newer running locally
- `psql` on PATH (used by `npm run db:migrate` / `db:seed`)

## Setup

1. **Create the database**

   ```bash
   createdb shisha_lounge
   ```

2. **Configure environment**

   Copy `.env.example` to `.env` at the repo root and fill in real values. At minimum:

   ```env
   DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/shisha_lounge
   JWT_SECRET=<long random string — node -e "console.log(require('crypto').randomBytes(48).toString('hex'))">
   CLIENT_ORIGIN=http://localhost:5173
   PORT=4000
   TAX_RATE=0.13   # Ontario HST — defaults to 0.08 if unset
   ```

3. **Install all dependencies (root, server, client)**

   ```bash
   npm run install:all
   ```

4. **Run the migrations and seed data**

   ```bash
   psql -U postgres -d shisha_lounge -f database/001_schema.sql
   psql -U postgres -d shisha_lounge -f database/002_seed.sql
   psql -U postgres -d shisha_lounge -f database/003_extensions.sql
   psql -U postgres -d shisha_lounge -f database/004_seed_inventory.sql
   psql -U postgres -d shisha_lounge -f database/005_admin_module.sql
   psql -U postgres -d shisha_lounge -f database/006_seed_admin.sql
   ```

   `005_admin_module.sql` extends the existing tables (adds email/phone/photo/etc. to `staff`, etc.) and creates new tables (`employee_documents`, `leave_requests`, `suppliers`, `customers`, `reservations`, `expenses`, `shifts`). `006_seed_admin.sql` adds an admin user, a couple of new roles, two suppliers, sample customers, and a sample expense.

   Or, if `psql` is on your PATH and `$DATABASE_URL` is set in your shell:

   ```bash
   npm run db:reset       # runs 001 + 002
   psql "$DATABASE_URL" -f database/003_extensions.sql
   psql "$DATABASE_URL" -f database/004_seed_inventory.sql
   ```

   The seed file calls `CREATE EXTENSION IF NOT EXISTS pgcrypto;` — on vanilla local installs it works out of the box. On managed Postgres you may need admin privileges.

5. **Start both server and client**

   ```bash
   npm run dev
   ```

   - API + Socket.io: <http://localhost:4000>
   - Web client:      <http://localhost:5173>

   Vite proxies `/api` and `/socket.io` to the API server, so the client makes same-origin requests in development.

## Default PINs (CHANGE FOR PRODUCTION)

Seeded by `database/002_seed.sql` and `database/006_seed_admin.sql`:

| Name             | Role          | PIN  |
| ---------------- | ------------- | ---- |
| Admin            | admin         | 1234 |
| Lounge Manager   | manager       | 9999 |
| Hassan Hookah    | hookah_master | 2222 |
| Sami Cleaner     | cleaner       | 3333 |
| Aiden Server     | staff         | 1234 |
| Maya Server      | staff         | 5678 |

Two people share PIN 1234 (Admin and Aiden) — at login, you pick from the dropdown so it's still unambiguous. Change these via the **Employees** page (admin/manager) before going live.

## Database tables at a glance

- `staff` — name, role (`staff` / `manager`), bcrypt-hashed PIN, active flag
- `tables` — physical seating with label, seats, status
- `menu_categories` / `menu_items` — menu (items can optionally link to `inventory_items`)
- `orders` — one open order per table; partial unique index enforces it
- `order_items` — items snapshot price/name at insert time so menu changes don't rewrite history
- `attendance` — one row per shift (clock in / out); partial unique index prevents double clock-in
- `inventory_items` — stockable physical things, with reorder threshold + suggested order qty
- `inventory_movements` — audit log of every stock change

## Architecture notes

- **No ORM** — every query uses `pg` with parameterized SQL (`$1, $2, …`). String concatenation is never used.
- **Money is in cents** (`price_cents`, `total_cents`, …) to avoid float rounding bugs.
- **One open order per table** is enforced both by the API and by a partial unique index.
- **Price/name snapshots** — order items copy the menu's name and price at insert time. Editing the menu later never retroactively changes a historical bill.
- **Transactions** wrap multi-step writes (opening an order also marks the table occupied; closing also frees the table; adding an item also decrements inventory). Either everything succeeds or nothing does.
- **JWT** — issued on login, verified on every API request, and re-verified for Socket.io handshakes. Role enforcement is on the server.
- **Rate limiting** — `/api/auth/*` slows PIN brute-force; `/api/public/*` slows order spam.
- **Inventory accounting** — when an order item is added, its linked inventory deducts `consume_per_order × quantity`. Voiding the item credits it back. All movements are logged for the manager to audit.

## Socket events

| Event             | Direction        | Payload                              |
| ----------------- | ---------------- | ------------------------------------ |
| `tables:updated`  | server → clients | `{ table }`                          |
| `orders:created`  | server → clients | `{ order }` (full order + items)     |
| `orders:updated`  | server → clients | `{ order }` (full order + items)     |
| `orders:closed`   | server → clients | `{ orderId, tableId, total_cents? }` |

Clients send the JWT in `socket.auth.token`; invalid tokens are rejected at handshake.

## Useful npm scripts

| Script                    | Purpose                                          |
| ------------------------- | ------------------------------------------------ |
| `npm run dev`             | Run server + client together with nice prefixes  |
| `npm run dev:server`      | Just the API (nodemon)                           |
| `npm run dev:client`      | Just the Vite dev server                         |
| `npm run db:migrate`      | Apply `database/001_schema.sql`                  |
| `npm run db:seed`         | Apply `database/002_seed.sql`                    |
| `npm run db:reset`        | Migrate then seed (idempotent — drops + recreates) |

## Going to production

Before exposing this to the internet:

- Change `JWT_SECRET` to a long random value and the seed PINs to fresh ones.
- Set `NODE_ENV=production`; run the server with a real process manager (pm2, systemd).
- Build the client (`cd client && npm run build`) and serve `client/dist` from any static host (or from Express).
- Put both behind HTTPS — JWT is bearer-only, so TLS is non-negotiable.
- Tighten `CLIENT_ORIGIN` to the exact production URL.
- Configure backups on the Postgres database.
- Set `TAX_RATE=0.13` for Ontario HST.

## Venue

**Bab el Hara**
123 Example St, Ottawa, ON
(613) 555-0100
Daily 12 pm – 2 am
