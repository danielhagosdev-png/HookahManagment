# Hookah Lounge POS and Management System

A full-stack point-of-sale and management system for a hookah lounge. Guests browse the menu and order from their own phone, staff run tables and orders in real time, and managers handle employees, payroll, stock and reports from one dashboard. It includes a web app, a mobile app for waiters, and a shared API.

<!--
## Screenshots

| Landing page | Tables | Admin dashboard | Waiter app |
| --- | --- | --- | --- |
| ![Landing page](docs/screenshots/landing.png) | ![Tables](docs/screenshots/tables.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Waiter app](docs/screenshots/waiter-app.png) |
-->

## Features

**Guests**
- Scan a table QR code, browse the menu and send an order from their phone
- Interactive 3D landing page
- Loyalty account with points
- Five languages: English, French, Arabic (right-to-left), Amharic and Tigrinya

**Staff**
- PIN login with role-based access
- Live table grid, open tabs and a preparation board
- Clock in and out, with personal shift history
- Waiter mobile app for tables, orders and shifts

**Managers**
- Employees, attendance, leave and payroll
- Inventory, suppliers and deliveries, with low-stock alerts
- Reservations, expenses, reports and daily summaries
- Floor layout, cleaning schedules and an audit log

## Tech stack

| Part | Technology |
| --- | --- |
| Web app | React 18, Vite, Tailwind CSS, React Router, i18next, Three.js (React Three Fiber) |
| Mobile app | React Native, Expo, React Navigation |
| API | Node.js, Express, Socket.io, Zod, JWT, bcrypt |
| Database | PostgreSQL, plain SQL through `pg` (no ORM) |
| Deployment | Docker Compose, Nginx |

## Architecture

```mermaid
flowchart LR
  web["Web app (React)"] -- "REST + Socket.io" --> api["API (Express)"]
  mobile["Waiter app (React Native)"] -- "REST + Socket.io" --> api
  api --> db[("PostgreSQL")]
```

Both apps use the same REST API. When a table or order changes, the server sends the update over Socket.io, so every connected device stays in sync without refreshing.

A few design choices:
- **Money is stored in cents** to avoid rounding errors.
- **Order items keep the name and price from the time of sale,** so later menu changes never alter an old bill.
- **Multi-step writes run in transactions.** Adding an item to an order also updates the stock, and both succeed or fail together.
- **A partial unique index allows only one open order per table,** even if two waiters act at once.

## Getting started

### Option 1: Docker

You need Docker with Docker Compose.

```bash
cd shisha-lounge
cp .env.example .env
```

In `.env`, set:
- `POSTGRES_PASSWORD`: any password. Letters and numbers only is simplest.
- `DATABASE_URL`: use the same password here. Keep the host as `db`.
- `JWT_SECRET`: a long random string. You can generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then start everything:

```bash
docker compose up --build
```

Open <http://localhost>. The first start creates the database and loads the demo data.

### Option 2: Run it locally

You need Node.js 18 or newer and PostgreSQL 14 or newer.

```bash
cd shisha-lounge
cp .env.example .env
```

In `.env`, set `JWT_SECRET` as above and point `DATABASE_URL` to your own PostgreSQL, for example `postgres://postgres:your-password@localhost:5432/shisha_lounge`.

```bash
createdb -U postgres shisha_lounge
psql -U postgres -d shisha_lounge -f database/init.sql
npm run install:all
npm run dev
```

Open <http://localhost:5173>. The API runs on port 4000.

### Waiter mobile app

Start the API first. Then set `SERVER_URL` in `waiter-app/src/api/client.js` to your computer's local IP address, and connect your phone to the same Wi-Fi.

```bash
cd waiter-app
npm install
npx expo start
```

Scan the QR code with the Expo Go app. More details are in the [waiter app README](waiter-app/README.md).

### Demo logins

Choose **Staff sign-in** and pick a name:

| Name | Role | PIN |
| --- | --- | --- |
| Admin | Admin | 1234 |
| Lounge Manager | Manager | 9999 |
| Maya Server | Staff | 5678 |

These accounts are demo data. Change the PINs before any real use.

## Project structure

```
├── shisha-lounge/
│   ├── client/              React web app
│   │   └── src/
│   │       ├── components/  Shared components and 3D scenes
│   │       ├── i18n/        Translations
│   │       └── pages/       Guest, staff and admin pages
│   ├── server/              Express API
│   │   └── src/
│   │       ├── middleware/  Auth, rate limiting, error handling
│   │       ├── routes/      REST endpoints by feature
│   │       └── socket.js    Real-time updates
│   ├── database/            SQL migrations and demo data
│   └── docker-compose.yml
└── waiter-app/              React Native app for waiters
```

## More documentation

- [Web app and API guide](shisha-lounge/README.md)
- [Technical documentation](shisha-lounge/TECHNICAL_DOCUMENTATION.md): database schema, API endpoints and deployment
- [Waiter app](waiter-app/README.md)
