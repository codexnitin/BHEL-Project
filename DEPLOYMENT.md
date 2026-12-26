# Deploying SMIMP v3 (Vercel + Render + PostgreSQL)

All deployment configuration files are already included:
- [client/vercel.json](client/vercel.json) — SPA route rewrites + Google OAuth COOP popup headers
- [render.yaml](render.yaml) — One-click Blueprint for the Express API + PostgreSQL database

---

## Step 1 — Push the changes to GitHub

```powershell
cd "c:\Users\modgi\OneDrive\Desktop\BHEL Project\smimp"
git add .
git commit -m "SMIMP v3: Swiss Precision UI, Google OAuth 2.0, QR scanner fix, deploy configs"
git push origin master
```

*(`.env` and `*.db` are already excluded by `.gitignore`.)*

---

## Step 2 — Deploy Backend + PostgreSQL on Render

1. Go to https://dashboard.render.com → **New +** → **Blueprint**.
2. Connect your GitHub repository (`codexnitin/BHEL-Project`).
3. Render automatically reads `render.yaml` and creates:
   - **`smimp-db`** (managed PostgreSQL database)
   - **`smimp-api`** (Node.js + Express + Socket.IO server)
4. When prompted for the unsynced environment variables:
   - **`GOOGLE_CLIENT_ID`**: `25125467417-sspvtlf911m73ndbplrdcs7gg5lmarco.apps.googleusercontent.com`
   - **`CLIENT_URL`**: leave as a placeholder for now (e.g. `https://smimp.vercel.app`), and update it right after Step 3!
5. Click **Apply**. On first startup, `smimp-api` automatically connects to Postgres, runs migrations `001`–`004`, and seeds initial data.
6. Copy your live backend URL (e.g. `https://smimp-api.onrender.com`).

---

## Step 3 — Deploy Frontend on Vercel

1. Go to https://vercel.com/new and import `codexnitin/BHEL-Project`.
2. Set **Root Directory** to **`client`**.
3. Framework Preset auto-detects **Vite** (`npm run build` → `dist`).
4. Add these **Environment Variables**:
   - `VITE_API_URL` = `https://smimp-api.onrender.com/api`
   - `VITE_SOCKET_URL` = `https://smimp-api.onrender.com`
   - `VITE_GOOGLE_CLIENT_ID` = `25125467417-sspvtlf911m73ndbplrdcs7gg5lmarco.apps.googleusercontent.com`
5. Click **Deploy** and copy your live frontend URL (e.g. `https://smimp.vercel.app`).

---

## Step 4 — Wire Up Production URLs (CORS & Google OAuth)

1. In **Render → `smimp-api` → Environment**, update:
   - `CLIENT_URL` = `https://smimp.vercel.app` *(exact URL, no trailing slash)*
2. In **Google Cloud Console → `SMIMP BHEL Project` → Credentials → `SMIMP Local`**:
   - Open https://console.cloud.google.com/apis/credentials?project=optimum-shore-518913-q0
   - Under **Authorised JavaScript origins**, click **+ Add URI** and add:
     - `https://smimp.vercel.app` *(your exact Vercel domain)*
   - Click **Save**.
3. Under **OAuth consent screen → Audience**, click **Publish app** so anyone with a Google account can sign in.

*(Note: Because the app runs on HTTPS in production, the **QR Camera Scanner** will also work natively on phones and tablets!)*
