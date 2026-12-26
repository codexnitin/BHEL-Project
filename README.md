# SMIMP — Smart Material & Inventory Management Platform

SMIMP is an enterprise-grade, real-time Material Lifecycle and Inventory Management Platform built with **React 19 + Vite**, **Express 5**, **Knex.js** (SQLite / Node `node:sqlite` / PostgreSQL), and **Socket.IO**.

It covers end-to-end industrial operations: consignment tracking (**C-Notes**), quality inspections (**QC**), warehouse bin management, inventory ledgers, purchase orders (**POs**), QR/barcode tracking, departmental requisitions (**SIVs**), reporting (PDF / Excel / CSV), and immutable audit trails.

---

## ✨ What's New in SMIMP v2.0

- **Real Google OAuth 2.0 Authentication** — Server-side ID token verification via `google-auth-library`, automatic account creation for any verified Google account (default role: `viewer`), safe email-to-Google account linking, profile avatar sync, and **Self-Service Email Sign-Up**.
- **Redesigned Industrial Precision UI** — Obsidian dark & Alabaster light themes (persisted in `localStorage`), uniform `lucide-react` icons, `Plus Jakarta Sans` + `Inter` + `JetBrains Mono` typography with `tabular-nums`, split-screen auth page, responsive mobile drawer sidebar, and live Socket.IO status badge.
- **Actionable Live Dashboard** — Replaced mocked monthly charts with real 6-month `inventory_transactions` aggregations, material lifecycle pipeline bar, category valuation chart, **1-click Draft PO** generation from low-stock alerts, and **1-click SIV Approve/Reject** right from the dashboard.
- **Operational Utilities**:
  - **CSV Bulk Import** modal with downloadable template & instant preview on Materials page
  - **Low-Stock filter chip** & 1-click replenishment PO drafting
  - **Printable SIV Issue Vouchers** (`@media print` gate pass view)
  - **SIV Rejection workflow** with reason tracking & user notifications
  - **Expanded `Ctrl+K` Command Palette** searching Materials, Vendors, POs, C-Notes, and SIVs with keyboard navigation
- **Security & Reliability Fixes**:
  - Fixed nullish-coalescing bug (`quantity = 0` / `cost = 0`) in materials update
  - Added strict field allowlists (prevents mass-assignment on users/materials/vendors/POs/org)
  - Collision-safe sequential ID generator (`MAT-0001`, `PO-2026-0001`, `QI-2026-0001`, `CN-2026-0001`, `SIV-2026-0001`)
  - Built-in `node:sqlite` fallback when `better-sqlite3` native bindings are unavailable (e.g. Node 24+/26+ on Windows)

---

## 🚀 Quick Start

### 1. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Edit .env to set JWT_SECRET, JWT_REFRESH_SECRET, and optionally GOOGLE_CLIENT_ID
npm run dev
```

On first start, the server automatically runs migrations and seeds sample industrial data.

### 2. Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

---

## 🔐 Enabling Google Sign-In

Anyone with a verified Google account can sign in once `GOOGLE_CLIENT_ID` is configured:

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Configure the **OAuth consent screen** (External → add your app name `SMIMP`).
3. Create **Credentials → OAuth client ID → Web application**.
4. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173`
   - (and your production domain when deployed)
5. Paste the Client ID into `server/.env`:
   ```env
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_DEFAULT_ROLE=viewer
   # Optional: leave empty to allow any Google account
   GOOGLE_ALLOWED_DOMAINS=
   ```
6. Restart the backend server. The official **Continue with Google** button activates automatically.

---

## 🔑 Pre-Seeded Local Accounts (Dev Only)

Default password: **`Admin@123`**

| Role | Email |
|---|---|
| Super Admin | `superadmin@smimp.com` |
| Org Admin | `admin@smimp.com` |
| Inventory Manager | `inventory@smimp.com` |
| Quality Manager | `quality@smimp.com` |
| Warehouse Manager | `warehouse@smimp.com` |
| Store Keeper | `storekeeper@smimp.com` |
| Material Team | `material@smimp.com` |
| DTG Team | `dtg@smimp.com` |
| Viewer | `viewer@smimp.com` |

> **Note:** New users who sign in via **Google** or **Create Account** receive the `viewer` role by default. Administrators can upgrade their role in **Users** (`/settings/users`).

---

## 🛠️ Tech Stack

- **Frontend:** React 19, Vite, React Router 7, Recharts, Lucide Icons, Socket.IO Client, Axios, React Hot Toast, HTML5-QRCode
- **Backend:** Node.js, Express 5, Knex.js, Socket.IO, Google Auth Library, JWT, bcryptjs, PDFKit, ExcelJS
- **Database:** SQLite (`better-sqlite3` or built-in `node:sqlite`) for local dev, PostgreSQL for production
