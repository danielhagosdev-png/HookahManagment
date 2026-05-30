# Cloud 9 Hookah Lounge Management System – Technical Documentation

**Version:** 0.1.0  
**Last Updated:** 2026-05-29  
**Confidentiality:** Internal / Developer Use

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Technology Stack](#2-technology-stack)
3. [Project Structure](#3-project-structure)
4. [Database Schema](#4-database-schema)
5. [API Endpoints](#5-api-endpoints)
6. [Workflow Descriptions](#6-workflow-descriptions)
7. [Deployment Guide](#7-deployment-guide)

---

## 1. System Architecture

### 1.1 Overview

The system follows a three-tier architecture: a React web client and a React Native mobile app both communicate exclusively through the Express REST API. The API owns the PostgreSQL database. Real-time events (order updates, table status changes, waiter calls) are pushed via Socket.IO, eliminating polling. All services run as Docker containers orchestrated by Docker Compose.

### 1.2 Architecture Diagram

```mermaid
graph TD
    subgraph Client Layer
        A[Admin Dashboard<br/>React · Vite · Tailwind]
        B[Waiter Mobile App<br/>React Native · Expo]
        C[Customer Portal<br/>React · QR-accessible]
    end

    subgraph API Layer
        D[Express API Server<br/>Node.js · port 4000]
        E[Socket.IO<br/>Real-time events]
    end

    subgraph Data Layer
        F[(PostgreSQL 16<br/>shisha_lounge DB<br/>port 5433)]
        G[/uploads/<br/>Images · Documents/]
    end

    subgraph Infrastructure
        H[Docker Compose]
        I[Nginx<br/>Static host · port 80]
    end

    A -- REST + WebSocket --> D
    B -- REST + WebSocket --> D
    C -- REST --> D
    D -- pg driver --> F
    D -- multer / sharp --> G
    D -- emit events --> E
    E -- push --> A
    E -- push --> B
    I -- serves --> A
    H -- orchestrates --> D
    H -- orchestrates --> F
    H -- orchestrates --> I
```

### 1.3 Docker Containers

| Container | Image | Port | Role |
|-----------|-------|------|------|
| `db` | `postgres:16-alpine` | 5433 → 5432 | Persistent PostgreSQL database. Initialized from `database/init.sql` on first run. Data persisted in named volume `postgres_data`. |
| `server` | Custom Node.js image | 4000 → 4000 | Express REST API + Socket.IO server. Reads `DATABASE_URL` and `JWT_SECRET` from environment. |
| `client` | Custom Nginx image | 80 → 80 | Serves the pre-built React SPA. Nginx proxies `/api/*` and `/socket.io/*` to the server container. |

### 1.4 Communication Patterns

| Pattern | Transport | Used For |
|---------|-----------|----------|
| REST HTTP | JSON over HTTPS | All CRUD operations, auth, reports |
| Socket.IO (WebSocket) | Persistent WS | Order updates, table status, waiter calls, cleaning alerts |
| Server-Sent push | Socket.IO rooms | `staff` room, `managers` room, per-table rooms |

---

## 2. Technology Stack

### 2.1 Frontend – Admin Dashboard & Customer Portal

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18 | UI component framework |
| Vite | 5 | Build tool, HMR, code splitting |
| Tailwind CSS | 3 | Utility-first styling |
| React Router | 6 | Client-side routing, lazy loading |
| i18next | latest | Multi-language support (EN, FR, AR, AM, TI) |
| Socket.IO Client | 4 | Real-time event subscription |
| Recharts | latest | Dashboard charts and graphs |

### 2.2 Backend – API Server

| Technology | Version | Purpose |
|------------|---------|---------|
| Node.js | ≥ 20 LTS | Runtime |
| Express | 4.19 | HTTP routing and middleware |
| Socket.IO | 4.7 | WebSocket server |
| `pg` | 8.12 | PostgreSQL driver (no ORM) |
| `jsonwebtoken` | 9 | Staff JWT authentication |
| `bcryptjs` | 2.4 | PIN hashing (12 rounds in production) |
| `zod` | 3.23 | Request schema validation |
| `multer` + `sharp` | latest | File upload and image optimisation |
| `node-cron` | 4 | Scheduled jobs (cleaning alerts, backups) |
| `node-cache` | 5 | In-process response caching |
| `helmet` | 7 | HTTP security headers |
| `express-rate-limit` | 7 | Brute-force protection |
| `morgan` | 1.10 | HTTP request logging |

### 2.3 Mobile – Waiter App

| Technology | Purpose |
|------------|---------|
| React Native | Cross-platform iOS / Android |
| Expo | Managed workflow, OTA updates |
| React Navigation | Screen navigation |
| Expo Secure Store | JWT storage |
| Socket.IO Client | Live order / table updates |

### 2.4 Database

| Technology | Purpose |
|------------|---------|
| PostgreSQL 16 | Primary relational data store |
| `pg` (node-postgres) | Driver — all queries use parameterized statements |
| No ORM | All SQL is hand-written for full control and auditability |
| Partial unique indexes | Business-rule enforcement (e.g. one open order per table) |
| `TIMESTAMPTZ` everywhere | All timestamps are UTC with time-zone awareness |

### 2.5 DevOps & Infrastructure

| Technology | Purpose |
|------------|---------|
| Docker | Container packaging |
| Docker Compose | Multi-container orchestration |
| Nginx | Static asset serving + reverse proxy |
| pm2 *(optional)* | Process manager for bare-metal deployments |
| PostgreSQL `pg_dump` | Automated daily database backups |

---

## 3. Project Structure

```
shisha-lounge/
│
├── docker-compose.yml          # Service definitions for db, server, client
├── package.json                # Root workspace config
│
├── database/
│   ├── init.sql                # Concatenated schema + seed (loaded by Docker on init)
│   ├── 001_schema.sql          # Core tables: staff, tables, orders, menu_items
│   ├── 002_seed.sql            # Default menu categories and sample data
│   ├── 003_extensions.sql      # pg_trgm, etc.
│   ├── 005_admin_module.sql    # Attendance, payroll, expenses, suppliers
│   ├── 007_advanced_features.sql # Equipment, incidents, checklists, documents
│   ├── 009_new_features.sql    # Reservations, feedback, cleaning zones
│   ├── 013_payroll.sql         # Payroll tables and salary periods
│   ├── 016_loyalty.sql         # Customers, loyalty_transactions, redemptions
│   ├── 019_washrooms.sql       # Washroom monitoring and requests
│   ├── 021_cleaning_zones.sql  # Cleaning zone assignments
│   └── 023_performance_indexes.sql  # Additional query indexes
│
├── server/
│   ├── index.js                # Entry point: builds app, starts HTTP server, attaches Socket.IO
│   ├── package.json
│   ├── Dockerfile
│   ├── seed-flavors.js         # One-off flavor seeder script
│   │
│   └── src/
│       ├── app.js              # Express app factory: registers all routers
│       ├── config.js           # Environment variable validation and defaults
│       ├── db.js               # pg Pool, query(), withTransaction()
│       ├── socket.js           # Socket.IO setup and emit helpers
│       ├── cron.js             # Scheduled jobs (backups, cleaning alerts)
│       ├── uploads.js          # Multer config and sharp image pipeline
│       │
│       ├── middleware/
│       │   ├── auth.js         # requireAuth (JWT verification)
│       │   ├── customerAuth.js # Customer portal token middleware
│       │   ├── error.js        # HttpError class, errorHandler, notFound
│       │   ├── localOnly.js    # Restrict certain routes to LAN IP range
│       │   ├── rateLimiter.js  # Rate limiter instances per route group
│       │   └── requireClockIn.js # Guard: staff must be clocked in
│       │
│       ├── routes/
│       │   ├── auth.js         # POST /login, POST /logout
│       │   ├── tables.js       # CRUD for physical tables
│       │   ├── orders.js       # Open/close/void orders, add/remove items
│       │   ├── sessions.js     # Session lifecycle, billing, payment, loyalty
│       │   ├── menu.js         # Menu categories and items management
│       │   ├── inventory.js    # Stock levels, movements, alerts
│       │   ├── staff.js        # Staff CRUD, PIN management
│       │   ├── attendance.js   # Clock in/out, shift history
│       │   ├── payroll.js      # Payroll generation, period management
│       │   ├── customers.js    # Customer accounts (admin view)
│       │   ├── customer.js     # Customer self-service portal
│       │   ├── public.js       # Unauthenticated: menu, guest orders, loyalty info
│       │   ├── dashboard.js    # Aggregated KPIs for admin dashboard
│       │   ├── reports.js      # Revenue, sales, shift reports
│       │   ├── cleaning.js     # Cleaning zone assignments and logs
│       │   ├── washrooms.js    # Washroom monitoring
│       │   ├── equipment.js    # Equipment inventory and service records
│       │   ├── incidents.js    # Incident reporting
│       │   ├── checklists.js   # Shift checklists
│       │   ├── feedback.js     # Customer feedback / waiter ratings
│       │   ├── leaves.js       # Leave requests
│       │   ├── reservations.js # Table reservations
│       │   ├── suppliers.js    # Supplier management
│       │   ├── expenses.js     # Expense tracking
│       │   ├── deliveries.js   # Delivery logging
│       │   ├── audit.js        # Audit trail
│       │   ├── backups.js      # Manual and scheduled database backups
│       │   ├── notifications.js # Notification settings
│       │   ├── manager.js      # Manager-level loyalty and bracket management
│       │   ├── settings.js     # Lounge-wide settings (HST rate, WiFi, etc.)
│       │   └── waiter-tables.js # Waiter ↔ table assignment
│       │
│       └── utils/
│           ├── audit.js        # logAudit() helper
│           ├── cache.js        # node-cache singleton
│           ├── loyalty.js      # calculatePoints() with tiered brackets
│           └── notifications.js # Push notifications to Socket.IO rooms
│
├── client/
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── Dockerfile
│   │
│   ├── public/                 # Static assets (images, favicon)
│   │
│   └── src/
│       ├── main.jsx            # React root mount
│       ├── App.jsx             # Route definitions (lazy-loaded pages)
│       ├── index.css           # Tailwind + global keyframe animations
│       │
│       ├── api/
│       │   ├── client.js       # Axios-style fetch wrapper with JWT injection
│       │   └── socket.js       # Socket.IO client singleton
│       │
│       ├── components/         # Shared UI: Layout, AdminLayout, QuickGuide, Logo…
│       ├── context/            # AuthContext, CustomerAuthContext
│       ├── data/               # quickGuide.json (static guide content)
│       ├── i18n/               # i18next config + locale JSON files (5 languages)
│       ├── pages/              # Route-level page components
│       │   ├── admin/          # 25+ admin pages (Dashboard, Payroll, Inventory…)
│       │   └── customer/       # Customer-facing pages (Landing, Menu, Order…)
│       └── utils/              # flavorImg.js, SoundManager.js
│
├── uploads/                    # Uploaded images (menu items, documents, avatars)
└── backups/                    # pg_dump backup files
```

---

## 4. Database Schema

### 4.1 Core Entity Relationship Diagram

```mermaid
erDiagram
    STAFF {
        serial id PK
        text name
        staff_role role
        text pin_hash
        boolean is_active
        text pay_type
        integer hourly_rate_cents
        integer monthly_salary_cents
    }

    TABLES {
        serial id PK
        text label UK
        integer seats
        table_status status
        text notes
    }

    ORDERS {
        serial id PK
        integer table_id FK
        integer opened_by FK
        integer closed_by FK
        integer customer_id FK
        order_status status
        integer subtotal_cents
        integer tax_cents
        integer total_cents
        integer hst_tax_cents
        integer final_total_cents
        integer tip_cents
        text payment_method
        text payment_status
        timestamptz opened_at
        timestamptz closed_at
    }

    ORDER_ITEMS {
        serial id PK
        integer order_id FK
        integer menu_item_id FK
        text name_snapshot
        integer unit_price_cents
        boolean is_shisha_snapshot
        integer quantity
        order_item_status status
        text notes
        integer created_by FK
    }

    MENU_CATEGORIES {
        serial id PK
        text name UK
        integer sort_order
        boolean is_active
    }

    MENU_ITEMS {
        serial id PK
        integer category_id FK
        text name
        integer price_cents
        boolean is_shisha
        boolean is_available
        text image_url
        text availability
        integer flavor_group_id FK
    }

    MENU_FLAVOR_GROUPS {
        serial id PK
        text name
        integer display_order
    }

    INVENTORY {
        serial id PK
        text name
        text category
        integer quantity
        text unit
        integer min_threshold
        integer cost_per_unit_cents
    }

    INVENTORY_MOVEMENTS {
        serial id PK
        integer inventory_id FK
        text movement_type
        integer quantity_change
        integer staff_id FK
        text notes
        timestamptz created_at
    }

    CUSTOMERS {
        serial id PK
        text name
        text phone UK
        text email
        text pin_hash
        integer loyalty_points
        integer total_spent_cents
    }

    LOYALTY_TRANSACTIONS {
        serial id PK
        integer customer_id FK
        integer order_id FK
        integer points_change
        integer amount_spent_cents
        text description
    }

    REDEMPTIONS {
        serial id PK
        integer customer_id FK
        integer order_id FK
        text code UK
        text status
        integer points_used
    }

    ATTENDANCE {
        serial id PK
        integer staff_id FK
        timestamptz clocked_in_at
        timestamptz clocked_out_at
        text notes
    }

    PAYROLL_PERIODS {
        serial id PK
        date period_start
        date period_end
        text status
        integer generated_by FK
    }

    PAYROLL_ENTRIES {
        serial id PK
        integer period_id FK
        integer staff_id FK
        integer total_hours_minutes
        integer gross_pay_cents
        text pay_type
        boolean is_paid
    }

    CLEANING_ZONES {
        serial id PK
        text name
        text location
        text icon
        text color
        boolean is_active
    }

    CLEANING_ASSIGNMENTS {
        serial id PK
        integer zone_id FK
        integer staff_id FK
        text shift
        boolean is_active
    }

    CLEANING_LOGS {
        serial id PK
        integer zone_id FK
        integer staff_id FK
        text status
        text notes
        timestamptz cleaned_at
    }

    WASHROOMS {
        serial id PK
        text name
        text location
        boolean is_active
    }

    WASHROOM_REQUESTS {
        serial id PK
        integer washroom_id FK
        text table_number
        text message
        text status
        timestamptz created_at
    }

    EQUIPMENT {
        serial id PK
        text name
        text category
        text condition
        date last_serviced
        date next_service_due
    }

    INCIDENTS {
        serial id PK
        integer reported_by FK
        text title
        text description
        text severity
        text status
    }

    LOUNGE_SETTINGS {
        serial id PK
        text key UK
        text value
    }

    AUDIT_LOG {
        serial id PK
        integer employee_id FK
        text action
        text table_name
        integer record_id
        jsonb old_values
        jsonb new_values
        timestamptz created_at
    }

    STAFF ||--o{ ORDERS : "opens/closes"
    TABLES ||--o{ ORDERS : "hosts"
    ORDERS ||--o{ ORDER_ITEMS : "contains"
    MENU_ITEMS ||--o{ ORDER_ITEMS : "referenced by"
    MENU_CATEGORIES ||--o{ MENU_ITEMS : "groups"
    MENU_FLAVOR_GROUPS ||--o{ MENU_ITEMS : "categorises"
    CUSTOMERS ||--o{ ORDERS : "linked to"
    CUSTOMERS ||--o{ LOYALTY_TRANSACTIONS : "earns"
    CUSTOMERS ||--o{ REDEMPTIONS : "redeems"
    ORDERS ||--o{ LOYALTY_TRANSACTIONS : "triggers"
    STAFF ||--o{ ATTENDANCE : "records"
    STAFF ||--o{ PAYROLL_ENTRIES : "included in"
    PAYROLL_PERIODS ||--o{ PAYROLL_ENTRIES : "contains"
    CLEANING_ZONES ||--o{ CLEANING_ASSIGNMENTS : "has"
    CLEANING_ZONES ||--o{ CLEANING_LOGS : "logged against"
    STAFF ||--o{ CLEANING_ASSIGNMENTS : "assigned to"
    WASHROOMS ||--o{ WASHROOM_REQUESTS : "receives"
    INVENTORY ||--o{ INVENTORY_MOVEMENTS : "tracked by"
    STAFF ||--o{ INCIDENTS : "reports"
    STAFF ||--o{ AUDIT_LOG : "generates"
```

### 4.2 Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| Prices stored in cents (integer) | Eliminates floating-point rounding errors in all monetary calculations |
| Price snapshotted on `order_items` | Historical orders remain accurate even after menu price changes |
| Partial unique index on `orders` | Enforces one open order per table at the DB level — no application-layer race condition |
| No ORM | Full SQL control; all queries are parameterised against SQL injection |
| `withTransaction()` helper | Ensures atomicity for multi-step operations (orders, payroll, billing) |
| `TIMESTAMPTZ` everywhere | All timestamps stored in UTC, rendered in local time on the client |

---

## 5. API Endpoints

All authenticated endpoints require `Authorization: Bearer <token>` (JWT). Routes marked `[local]` are additionally restricted to the lounge's LAN subnet.

### 5.1 Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/login` | — | Staff PIN login. Returns JWT. |
| POST | `/api/auth/logout` | JWT | Invalidates session (client-side token drop). |
| GET | `/api/auth/me` | JWT | Returns current staff profile. |

### 5.2 Public (Guest / Customer)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/public/menu` | — | Full menu grouped by category. |
| GET | `/api/public/tables` | — | List of tables (id + label). |
| GET | `/api/public/tables/:id/session` | — | Check if a table has an open tab. |
| POST | `/api/public/orders/:tableId/items` | — | Guest places order (with optional loyalty login/register). |
| GET | `/api/public/loyalty-info` | — | Points brackets and redemption rules. |
| GET | `/api/public/lounge-info` | — | Name, address, hours, WiFi. |
| POST | `/api/public/washroom-request` | — | Customer requests washroom attention. |
| POST | `/api/public/cleaning-request` | — | Customer reports a cleaning issue. |

### 5.3 Tables

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/tables` | JWT | List all tables with current status. |
| POST | `/api/tables` | JWT | Create a new table. |
| PUT | `/api/tables/:id` | JWT | Update label, seats, status, notes. |
| DELETE | `/api/tables/:id` | JWT | Remove table. |
| POST | `/api/tables/bulk` | JWT | Bulk-create tables. |
| PUT | `/api/tables/bulk-move` | JWT | Reassign open order to another table. |

### 5.4 Orders & Sessions

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/orders` | JWT | List orders (filterable by status, date). |
| POST | `/api/orders` | JWT | Open a new order on a table. |
| GET | `/api/orders/:id` | JWT | Order detail with items. |
| POST | `/api/orders/:id/items` | JWT | Add item(s) to open order. |
| PATCH | `/api/orders/:id/items/:itemId` | JWT | Update item status (pending→served). |
| DELETE | `/api/orders/:id/items/:itemId` | JWT | Void a single item. |
| PUT | `/api/sessions/:id/close` | JWT [local] | Close order, compute subtotal. |
| PUT | `/api/sessions/:id/payment` | JWT [local] | Set payment method, apply HST, award loyalty points. |
| PUT | `/api/sessions/:id/note` | JWT | Add waiter rating / order note. |
| POST | `/api/sessions/:id/quick-reorder` | JWT | Re-add last ordered item. |
| PUT | `/api/sessions/:id/assign-customer` | JWT | Link a customer account to an order. |
| POST | `/api/sessions/apply-redemption` | JWT | Apply a loyalty redemption code. |
| GET | `/api/bills/:id` | JWT | Full bill detail for a closed order. |

### 5.5 Menu

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/menu/categories` | JWT | List menu categories. |
| POST | `/api/menu/categories` | JWT | Create category. |
| PUT | `/api/menu/categories/:id` | JWT | Update category. |
| GET | `/api/menu/items` | JWT | List all menu items. |
| POST | `/api/menu/items` | JWT | Create item (with optional image upload). |
| PUT | `/api/menu/items/:id` | JWT | Update item. |
| DELETE | `/api/menu/items/:id` | JWT | Remove item. |
| PATCH | `/api/menu/items/:id/availability` | JWT | Toggle in-stock / out-of-stock / hidden. |

### 5.6 Inventory

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/inventory` | JWT | List all inventory items with current quantity. |
| POST | `/api/inventory` | JWT | Create inventory item. |
| PUT | `/api/inventory/:id` | JWT | Update item details or quantity (direct edit). |
| POST | `/api/inventory/:id/movement` | JWT | Log a stock movement (delivery, usage, wastage). |
| GET | `/api/inventory/alerts` | JWT | Items below minimum threshold. |

### 5.7 Staff & Attendance

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/staff` | JWT | List all staff. |
| POST | `/api/staff` | JWT | Create staff account. |
| PUT | `/api/staff/:id` | JWT | Update profile, role, PIN, pay details. |
| DELETE | `/api/staff/:id` | JWT | Deactivate staff account. |
| POST | `/api/attendance/clock-in` | JWT | Record clock-in. |
| POST | `/api/attendance/clock-out` | JWT | Record clock-out. |
| GET | `/api/attendance/me/current` | JWT | Get current shift for logged-in staff. |
| GET | `/api/attendance` | JWT | Full attendance history (filterable). |

### 5.8 Payroll

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/payroll/periods` | JWT | List payroll periods. |
| POST | `/api/payroll/generate` | JWT | Generate payroll draft for a date range. |
| GET | `/api/payroll/:periodId/entries` | JWT | Line-item payroll entries for a period. |
| PUT | `/api/payroll/:periodId/mark-paid` | JWT | Mark entire period as paid. |
| PUT | `/api/payroll/entries/:id/mark-paid` | JWT | Mark individual entry as paid. |

### 5.9 Customers & Loyalty

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/customers` | JWT | List all customers with loyalty balances. |
| GET | `/api/customers/:id` | JWT | Customer profile + transaction history. |
| PUT | `/api/customers/:id` | JWT | Edit customer details or adjust points manually. |
| GET | `/api/customer/profile` | Customer JWT | Self-service profile (loyalty portal). |
| GET | `/api/customer/history` | Customer JWT | Order and points history. |
| POST | `/api/manager/redemptions` | JWT | Issue a redemption code for a customer. |

### 5.10 Dashboard & Reports

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/dashboard` | JWT | Live KPIs: open tables, revenue today, active staff. |
| GET | `/api/reports/revenue` | JWT | Revenue breakdown by date range. |
| GET | `/api/reports/items` | JWT | Best-selling items. |
| GET | `/api/reports/staff` | JWT | Per-waiter order counts and ratings. |
| GET | `/api/reports/daily-summary` | JWT | Full day summary for end-of-day review. |

### 5.11 Additional Modules

| Module | Base Path | Key Operations |
|--------|-----------|----------------|
| Cleaning Zones | `/api/cleaning` | CRUD zones, assign staff, log cleans, check alerts |
| Washrooms | `/api/washrooms` | CRUD washrooms, receive requests, update status |
| Equipment | `/api/equipment` | CRUD, log service records, filter by condition |
| Incidents | `/api/incidents` | Create, list, update severity and status |
| Checklists | `/api/checklists` | Shift checklists, mark items done |
| Expenses | `/api/expenses` | Log and categorise operating expenses |
| Deliveries | `/api/deliveries` | Log supplier deliveries with items and costs |
| Suppliers | `/api/suppliers` | Supplier directory |
| Leaves | `/api/leaves` | Leave requests: create, approve, reject |
| Reservations | `/api/reservations` | Table reservations with guest details |
| Feedback | `/api/feedback` | Customer feedback and waiter ratings |
| Audit Log | `/api/audit` | Immutable action history |
| Settings | `/api/settings` | Lounge-wide configuration (HST, WiFi, loyalty) |
| Backups | `/api/backups` | List, trigger, and download `pg_dump` backups |
| Notifications | `/api/notifications` | Per-staff notification preferences |

---

## 6. Workflow Descriptions

### 6.1 Waiter Ordering Flow

```
1. LOGIN
   Staff opens /login → enters name + PIN
   → POST /api/auth/login
   → JWT stored in localStorage

2. CLOCK IN
   Staff clicks "Clock in" in top nav
   → POST /api/attendance/clock-in
   → Shift record created; requireClockIn middleware now passes

3. SELECT TABLE
   Staff opens /staff/tables
   → GET /api/tables
   → Sees real-time table grid (status colour-coded: green/amber/red)
   → Taps an "available" table

4. OPEN ORDER
   Staff taps "Open Tab"
   → POST /api/orders { table_id }
   → Table status → "occupied"
   → Socket.IO emits "table:update" → all connected clients update instantly

5. ADD ITEMS
   Staff browses menu (shisha vs bar)
   → POST /api/orders/:id/items { items: [...] }
   → Order items created with "pending" status
   → Socket.IO emits "order:created" → Prep Board lights up

6. PREP BOARD
   Kitchen/hookah prep staff view /staff/board
   → Items appear in real-time
   → Staff marks item "preparing" then "served"
   → PATCH /api/orders/:id/items/:itemId { status }

7. QUICK REORDER (optional)
   → POST /api/sessions/:id/quick-reorder
   → Duplicates last non-voided item instantly

8. CLOSE ORDER
   Staff taps "Close Tab"
   → PUT /api/sessions/:id/close [local only]
   → subtotal computed from non-voided items
   → Table status → "cleaning"
   → Socket.IO emits "order:closed"

9. PAYMENT
   Staff selects method (cash / card / loan)
   → PUT /api/sessions/:id/payment { payment_method, tip_cents }
   → HST applied if card (rate from lounge_settings)
   → final_total_cents = subtotal + HST + tip
   → Loyalty points calculated and awarded if customer linked
   → Revenue transaction logged
   → Response: { earned_points, final_total_cents }

10. CLOCK OUT (end of shift)
    → POST /api/attendance/clock-out
    → Shift duration calculated and stored
```

### 6.2 Payroll Generation Flow

```
1. MANAGER selects date range
   Admin → Payroll → set From / To dates

2. GENERATE DRAFT
   → POST /api/payroll/generate { period_start, period_end }
   Server:
     a. Creates payroll_period record
     b. Queries attendance table for all staff in date range
     c. For HOURLY staff:
          total_minutes = SUM(clocked_out_at - clocked_in_at)
          gross_pay = (total_minutes / 60) × hourly_rate_cents
     d. For SALARIED staff:
          working_days_in_period / total_working_days_in_month × monthly_salary_cents
     e. Creates one payroll_entry per staff member

3. REVIEW
   Manager reviews each row:
   → GET /api/payroll/:periodId/entries
   → Can view individual shift breakdown per employee
   → Adjustments: manager edits individual entry if needed

4. MARK PAID
   → PUT /api/payroll/:periodId/mark-paid
   → All entries in period: is_paid = true
   → Logged in audit_log

5. SALARY REPORT
   → GET /api/reports/salary (or navigate to /admin/salary-report)
   → Printable per-employee breakdown with hours, rate, gross pay
```

### 6.3 Cleaning Zone Flow

```
1. MANAGER SETUP
   → Admin → Cleaning Zones → Create Zone
   → POST /api/cleaning/zones { name, location, icon, color }
   → Assign staff to zone:
     POST /api/cleaning/zones/:id/assignments { staff_id, shift }

2. CLEANER NOTIFICATION
   → Cron job (node-cron) runs every 15 minutes
   → Checks last_cleaned timestamp per zone
   → If overdue: emits "cleaning_attention" via Socket.IO to assigned cleaners
   → Assigned cleaner receives push notification on their device

3. CLEANER LOGS CLEAN
   → POST /api/cleaning/logs { zone_id, status, notes }
   → status: "clean" | "needs_attention" | "in_progress"
   → Timestamp recorded; zone status resets

4. CUSTOMER REPORT
   → Customer taps "Report Issue" from digital menu
   → POST /api/public/cleaning-request { zone_id, message }
   → Socket.IO emits to "managers" room and assigned cleaners immediately
   → Manager sees alert badge on dashboard

5. MANAGER DASHBOARD
   → GET /api/cleaning/dashboard
   → Shows all zones with last-cleaned time, assignment, and overdue flag
```

---

## 7. Deployment Guide

### 7.1 Prerequisites

- Docker ≥ 24 and Docker Compose ≥ 2.20 installed on host
- Port 80 and 4000 available
- Minimum 2 GB RAM, 10 GB disk

### 7.2 Clone and Configure

```bash
git clone <repository-url> shisha-lounge
cd shisha-lounge
```

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# PostgreSQL
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_strong_password_here
POSTGRES_DB=shisha_lounge

# Server
DATABASE_URL=postgres://postgres:your_strong_password_here@db:5432/shisha_lounge
JWT_SECRET=at_least_64_random_hex_characters_here
JWT_EXPIRES_IN=12h
PORT=4000
CLIENT_ORIGIN=http://your-server-ip-or-domain
BCRYPT_ROUNDS=12
LOUNGE_SUBNET=192.168.1      # First 3 octets of your LAN

# Optional
NODE_ENV=production
```

### 7.3 Build and Start

```bash
# First run: builds all images and initialises the database
docker compose up --build -d

# View logs
docker compose logs -f server

# Check all containers are healthy
docker compose ps
```

The database is automatically initialised from `database/init.sql` on first run. Subsequent starts skip initialisation.

### 7.4 Access the Application

| URL | Description |
|-----|-------------|
| `http://<host>/` | Customer landing page |
| `http://<host>/login` | Staff login |
| `http://<host>/admin` | Management dashboard |
| `http://<host>/menu` | Public digital menu (QR target) |
| `http://<host>:4000/api` | API (direct) |

### 7.5 Stop and Restart

```bash
docker compose down          # Stop (keeps data volume)
docker compose down -v       # Stop and DELETE all data (destructive!)
docker compose restart server # Restart only the API server
```

### 7.6 Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | ✅ | — | Full PostgreSQL connection string |
| `JWT_SECRET` | ✅ | — | Minimum 24 chars; use 64+ random hex in production |
| `JWT_EXPIRES_IN` | — | `12h` | Token TTL |
| `PORT` | — | `4000` | API server port |
| `CLIENT_ORIGIN` | — | `http://localhost:5173` | CORS allowed origin |
| `BCRYPT_ROUNDS` | — | `12` | bcrypt cost factor (10–14 recommended) |
| `LOUNGE_SUBNET` | — | `192.168.1` | LAN subnet for local-only routes |
| `NODE_ENV` | — | `development` | Set to `production` in production |

### 7.7 Restore Database from Backup

```bash
# List available backups
ls backups/

# Restore into a running container
docker compose exec -T db psql \
  -U postgres \
  -d shisha_lounge \
  < backups/shisha_lounge_2026-05-29_03-00-00.sql

# Or restore from a custom-format pg_dump
docker compose exec -T db pg_restore \
  -U postgres \
  -d shisha_lounge \
  --clean \
  < backups/backup.dump
```

### 7.8 Manual Backup

```bash
docker compose exec db pg_dump \
  -U postgres \
  -d shisha_lounge \
  --no-password \
  > backups/manual_$(date +%Y-%m-%d).sql
```

Automated backups also run daily via `node-cron` (configurable in `server/src/cron.js`) and are stored in the `/backups` directory on the host.

### 7.9 Update Application

```bash
git pull origin main
docker compose up --build -d
```

Zero-downtime update is achieved because Docker Compose recreates only changed containers.

---

*End of Technical Documentation*
