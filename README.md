# SMIMP — Smart Material & Inventory Management Platform

[![Live Application](https://img.shields.io/badge/Live-smimp.vercel.app-141413?style=flat-square)](https://smimp.vercel.app)
[![API Status](https://img.shields.io/badge/API-smimp--api.onrender.com-0D9488?style=flat-square)](https://smimp-api.onrender.com/health)
[![React](https://img.shields.io/badge/React-19-52525B?style=flat-square)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Express-5-52525B?style=flat-square)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%20%7C%20SQLite-52525B?style=flat-square)](https://knexjs.org/)

SMIMP is an enterprise material lifecycle and inventory management platform designed for industrial manufacturing environments. It provides an auditable, real-time workflow from vendor consignment intake (C-Notes) and quality control inspections through bin-level warehouse storage, purchase order procurement, and departmental material issuance (SIVs).

---

## Live Deployment

| Component | URL | Hosting |
| :--- | :--- | :--- |
| **Web Application** | https://smimp.vercel.app | Vercel (Vite + React 19) |
| **Backend API** | https://smimp-api.onrender.com/api | Render (Node.js + Express 5 + Socket.IO) |
| **Health Check** | https://smimp-api.onrender.com/health | Render |
| **Database** | Managed PostgreSQL (`smimp-db`) | Render |

> Note: The backend runs on Render's free tier and spins down after periods of inactivity. The first request after idle time may take up to 50 seconds to respond.

---

## Architecture

```mermaid
flowchart LR
    subgraph Client ["Frontend (Vercel)"]
        UI["React 19 + Vite SPA"]
        GIS["Google Identity Services"]
        WS["Socket.IO Client"]
        QR["QR / Camera Scanner"]
    end

    subgraph Server ["Backend API (Render)"]
        API["Express 5 REST API"]
        Auth["Google OAuth + JWT Auth"]
        Audit["Audit Middleware"]
        IO["Socket.IO Server"]
        Export["PDFKit & ExcelJS Engine"]
    end

    subgraph Data ["Persistence"]
        PG[("PostgreSQL (Production)")]
        SQ[("SQLite / node:sqlite (Local Dev)")]
    end

    UI --> API
    GIS --> Auth
    WS <--> IO
    QR --> UI
    API --> Auth
    Auth --> Audit
    Audit --> Export
    Audit --> PG
    Audit --> SQ
```

---

## Key Modules & Capabilities

| Module | Description |
| :--- | :--- |
| **Operations Dashboard** | Real-time KPI metric strip, 6-month stock-in vs. stock-out flow from live ledger transactions, lifecycle stage pipeline, category valuation chart, quality outcome donut, low-stock reorder watchlist with one-click Draft PO generation, and inline SIV approval/rejection queues. |
| **Materials Catalog** | Full SKU/HSN/batch/serial tracking, low-stock filter chip, CSV bulk import with downloadable template and live preview, collision-safe ID generation (`MAT-XXXX`), and detailed material history views. |
| **Consignment Notes (C-Notes)** | Track inbound vendor shipments, transporter names, vehicle registration numbers, dispatch/arrival dates, PO/invoice references, and verification states. |
| **Quality Control (QC)** | Inspection queues (`pending`, `pass`, `fail`, `conditional`) with passed/failed quantity counts and automatic material status transitions. |
| **Store Issue Vouchers (SIV)** | Departmental requisitions with strict approval and rejection workflows (including rejection reasons and notifications), atomic stock deductions on issuance, and printable voucher slips (`@media print`). |
| **Purchase Orders (PO)** | Multi-line PO creation, subtotal/tax/discount calculations, status lifecycle (`draft`, `sent`, `acknowledged`, `partial`, `received`, `closed`, `cancelled`), and automated draft PO generation from low-stock alerts. |
| **Warehouses & Bins** | Multi-warehouse configuration with zone, rack, shelf, and capacity management, plus inter-warehouse transfer tracking. |
| **Inventory Ledger** | Full transaction audit trail covering `stock_in`, `stock_out`, `transfer`, `adjustment`, `return`, and `disposal`. |
| **QR & Barcode Tracking** | Printable QR label generation (`qrcode.react`) and direct browser webcam scanning (`html5-qrcode`) with camera switching, QR image upload fallback, and manual Material ID/SKU lookup. |
| **Global Command Palette** | Keyboard-driven `Ctrl+K` search across Materials, Vendors, Purchase Orders, C-Notes, and SIVs with arrow-key navigation. |
| **Reports & Exports** | Server-side PDF, Excel (`.xlsx`), and CSV exports for Materials, Inventory Transactions, C-Notes, SIVs, Quality Inspections, and Audit Logs. |
| **Audit Logs & RBAC** | Immutable record of system mutations and authentication events (`CREATE`, `UPDATE`, `DELETE`, `LOGIN`, `REGISTER`, `GOOGLE_LOGIN`, `GOOGLE_SIGNUP`). |

---

## Authentication & Security

- **Google OAuth 2.0:** Server-side ID token verification via `google-auth-library` (`verifyIdToken`), enforcing verified emails, automatic account provisioning for new users (defaulting to the least-privileged `viewer` role), safe account linking by `google_sub` or matching email, and Google avatar sync.
- **Session Management:** Short-lived JWT access tokens with rotated refresh tokens persisted in the database.
- **Self-Service Registration:** Optional public email/password sign-up controlled via `ALLOW_PUBLIC_SIGNUP`. Users who register via Google can optionally add a password under **Settings**.
- **Domain Restriction:** Set `GOOGLE_ALLOWED_DOMAINS` (comma-separated) to restrict Google Sign-In to specific organization domains, or leave blank to allow any verified Google account.
- **Hardening:** Strict field allowlists across controllers to prevent mass assignment, Helmet security headers including `Cross-Origin-Opener-Policy: same-origin-allow-popups` for OAuth popups, CORS origin validation, and collision-safe sequential ID generation.

---

## Role-Based Access Control (RBAC)

| Role | Access Scope |
| :--- | :--- |
| `super_admin` / `org_admin` | Full administration, user role management, SIV approval/rejection, audit logs, organization settings |
| `inventory_manager` | Materials, vendors, inventory transactions, purchase orders, C-Notes, SIVs |
| `quality_manager` | Quality inspection records and pass/fail/conditional decisions |
| `warehouse_manager` | Warehouse operations, inventory transactions, movements, SIV issuance |
| `store_keeper` | Day-to-day stores and issuance workflows |
| `material_team` | Consignment notes (C-Notes) creation and tracking |
| `dtg_team` | Store Issue Voucher (SIV) requisition creation |
| `viewer` | Read-only access (default role for new self-registered and Google OAuth accounts) |

---

## User Interface

SMIMP uses a restrained Swiss-precision industrial design system built with vanilla CSS custom properties and `lucide-react` vector icons:

- **Light & Dark Themes:** Warm-neutral paper light mode (default) and true neutral carbon dark mode, persisted in `localStorage`.
- **Typography:** `Inter` for UI copy and `JetBrains Mono` with `tabular-nums` for SKUs, document IDs, quantities, and currency values.
- **Responsive Shell:** Collapsible desktop sidebar, mobile navigation drawer, topbar breadcrumbs, live Socket.IO sync indicator, and clean print stylesheets for vouchers and labels.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, React Router 7, Recharts, Lucide React, Axios, Socket.IO Client, HTML5-QRCode, qrcode.react, React Hot Toast, date-fns |
| **Backend** | Node.js, Express 5, Knex.js, Socket.IO, Google Auth Library, JSON Web Token, bcryptjs, Helmet, PDFKit, ExcelJS |
| **Database** | PostgreSQL (`pg`) in production; SQLite (`better-sqlite3` with automatic built-in `node:sqlite` fallback) for zero-config local development |
| **Deployment** | Vercel (`client/vercel.json`), Render Blueprint (`render.yaml`), Docker Compose (`docker-compose.yml`) |

---

## Local Development

### Prerequisites
- Node.js v18 or higher (v20+ recommended; Node v24+/v26+ automatically falls back to built-in `node:sqlite` if `better-sqlite3` native bindings are unavailable)
- npm v9 or higher

### 1. Clone the repository
```bash
git clone https://github.com/codexnitin/BHEL-Project.git
cd BHEL-Project
```

### 2. Backend Setup
```bash
cd server
npm install
cp .env.example .env
# Update JWT_SECRET, JWT_REFRESH_SECRET, and optionally GOOGLE_CLIENT_ID in .env
npm run dev
```
On startup, the server connects to SQLite (`smimp.db`) by default, runs migrations `001` through `004`, and seeds sample data automatically.

### 3. Frontend Setup
```bash
cd client
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:5173 in your browser.

---

## Environment Variables

### Backend (`server/.env`)
| Variable | Required | Description |
| :--- | :---: | :--- |
| `PORT` | No | API server port (default: `5000`) |
| `CLIENT_URL` | Yes | Allowed frontend origin(s), comma-separated |
| `USE_POSTGRES` | No | `true` for PostgreSQL, `false` for SQLite (default) |
| `DATABASE_URL` | When Postgres | PostgreSQL connection string (SSL enabled automatically for remote hosts) |
| `JWT_SECRET` | Yes | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing refresh tokens |
| `GOOGLE_CLIENT_ID` | For Google Auth | OAuth 2.0 Web Client ID from Google Cloud Console |
| `GOOGLE_DEFAULT_ROLE` | No | Default role assigned to new Google users (`viewer`) |
| `GOOGLE_ALLOWED_DOMAINS` | No | Optional comma-separated domain allowlist |
| `ALLOW_PUBLIC_SIGNUP` | No | Enable/disable email registration (`true` by default) |

### Frontend (`client/.env`)
| Variable | Required | Description |
| :--- | :---: | :--- |
| `VITE_API_URL` | Yes | Backend API base URL (e.g. `https://smimp-api.onrender.com/api`) |
| `VITE_SOCKET_URL` | Yes | Socket.IO server origin (e.g. `https://smimp-api.onrender.com`) |
| `VITE_GOOGLE_CLIENT_ID` | Optional | Speeds up Google button rendering (also read from `/api/auth/config`) |

---

## Deployment

Full deployment instructions are documented in [DEPLOYMENT.md](DEPLOYMENT.md):

- **Frontend (Vercel):** Import the repository with **Root Directory** set to `client`. `client/vercel.json` handles SPA route rewrites and OAuth popup headers.
- **Backend + PostgreSQL (Render):** Deploy using the included `render.yaml` Blueprint, which provisions `smimp-db` and `smimp-api` with auto-generated JWT secrets and `/health` monitoring.
- **Google OAuth:** Add your production frontend origin (e.g. `https://smimp.vercel.app`) under **Authorised JavaScript origins** in Google Cloud Console and publish the OAuth consent screen.

---

## Seeded Development Accounts

Pre-seeded accounts share the local development password **`Admin@123`** (change or disable before exposing to untrusted users):

| Role | Email |
| :--- | :--- |
| Super Admin | `superadmin@smimp.com` |
| Org Admin | `admin@smimp.com` |
| Inventory Manager | `inventory@smimp.com` |
| Quality Manager | `quality@smimp.com` |
| Warehouse Manager | `warehouse@smimp.com` |
| Store Keeper | `storekeeper@smimp.com` |
| Material Team | `material@smimp.com` |
| DTG Team | `dtg@smimp.com` |
| Viewer | `viewer@smimp.com` |

---

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.
