# Deploying Crochet Pattern Builder

This guide puts the app online with three free services:

| Part | Service | What it does |
|---|---|---|
| Database | **Neon** | Stores saved designs and shapes (PostgreSQL) |
| Backend | **Render** | Runs the Spring Boot API from `backend/Dockerfile` |
| Frontend | **Vercel** | Serves the React app (and makes it installable on phones) |

You don't need to install anything on your computer. Everything happens in the browser, using your GitHub repository.

**Do the steps in this order:** Neon → Render → Vercel → back to Render once. Each site needs an address from the one before it:

1. **Neon** gives you the database address. Render needs it.
2. **Render** gives you the backend address. Vercel needs it.
3. **Vercel** gives you the frontend address. Render needs it, so it lets the frontend call the API.

Keep a notes file open while you go. You'll copy a few values from one site to the next.

> **Before you start:** push your latest code to GitHub (the `main` branch). Render and Vercel both deploy from there.

---

## Step 1: Database on Neon

1. Go to <https://neon.tech> and sign up (signing in with GitHub is easiest).
2. Click **New Project**.
   - **Project name:** `crochet` (any name works).
   - **Postgres version:** 17.
   - **Region:** pick one close to where you'll run the backend. For example, **AWS US East (Ohio)** matches Render's **Ohio** region. Keeping them close makes the app faster.
   - Click **Create project**.
3. On the project dashboard, click **Connect**. A box opens with a connection string.
   - Turn **Connection pooling** **off**. The backend already pools its own connections, so use the direct connection.
   - Click **Show password**, then copy the string. It looks like this:

     ```
     postgresql://neondb_owner:AbC123xyz@ep-cool-name-123456.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
     ```

4. Split that string into three values. The backend speaks Java's database format (JDBC), so the address is written a little differently:

   | Piece of the Neon string | Value to write down |
   |---|---|
   | The part between `//` and `:` | **DATABASE_USERNAME**, e.g. `neondb_owner` |
   | The part between `:` and `@` | **DATABASE_PASSWORD**, e.g. `AbC123xyz` |
   | Everything after `@`, up to and including the database name | Use it to build **DATABASE_URL** (below) |

   Build **DATABASE_URL** by putting `jdbc:postgresql://` in front of the host and database, and `?sslmode=require` at the end:

   ```
   jdbc:postgresql://ep-cool-name-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```

   - It starts with `jdbc:postgresql://`, not `postgresql://`.
   - There's **no** username or password in it.
   - Leave out `&channel_binding=require`. Just `?sslmode=require` is enough.

You don't need to create any tables. The backend creates them the first time it starts.

---

## Step 2: Backend on Render

1. Go to <https://render.com> and sign up with GitHub.
2. Click **New +** → **Web Service**.
3. Choose **Build and deploy from a Git repository**, then pick your `crochet-pattern-generator` repository. If you don't see it, click **Configure account** and give Render access to it.
4. Fill in the form:

   | Field | Value |
   |---|---|
   | **Name** | `crochet-backend` (this becomes part of the address) |
   | **Language** (or **Runtime**) | **Docker** |
   | **Branch** | `main` |
   | **Region** | The one closest to your Neon region (e.g. **Ohio**) |
   | **Root Directory** | `backend` |
   | **Dockerfile Path** | `./Dockerfile` (the default, relative to `backend`) |
   | **Instance Type** | **Free** |

5. Scroll to **Environment Variables** and add these four, using the values from Step 1:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | `jdbc:postgresql://ep-...neon.tech/neondb?sslmode=require` |
   | `DATABASE_USERNAME` | e.g. `neondb_owner` |
   | `DATABASE_PASSWORD` | your Neon password |
   | `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` for now. You'll change it in Step 4. |

   Don't set `PORT`. Render sets it for you, and the app reads it.

6. Open **Advanced** and set **Health Check Path** to `/api/shapes`. Render uses it to know when the app is ready.
7. Click **Deploy Web Service**. The first build takes about 5–10 minutes, because it downloads Java and builds the app. Watch the log. It's done when you see `Started BackendApplication` and the status turns **Live**.
8. Copy the address at the top of the page, e.g. `https://crochet-backend.onrender.com`. This is your **backend URL**.
9. Check it: open `https://crochet-backend.onrender.com/api/shapes` in your browser. You should see:

   ```json
   ["circle","sphere","cylinder","cone"]
   ```

If the deploy fails, scroll the log for the first red error. The most common causes are in [Troubleshooting](#troubleshooting).

---

## Step 3: Frontend on Vercel

1. Go to <https://vercel.com> and sign up with GitHub.
2. Click **Add New…** → **Project**, then **Import** your `crochet-pattern-generator` repository.
3. On the configure screen:

   | Field | Value |
   |---|---|
   | **Root Directory** | Click **Edit** and choose `frontend` |
   | **Framework Preset** | **Vite** (Vercel usually picks this for you) |
   | **Build Command** | `npm run build` (the default) |
   | **Output Directory** | `dist` (the default) |

4. Open **Environment Variables** and add one:

   | Key | Value |
   |---|---|
   | `VITE_API_URL` | your backend URL from Step 2, e.g. `https://crochet-backend.onrender.com` |

   - Use `https://`.
   - Don't add `/api` at the end (the app adds it).
   - Don't add a trailing `/`.

5. Click **Deploy**. It takes a minute or two.
6. When it finishes, click **Continue to Dashboard** and copy the main address under **Domains**, e.g. `https://crochet-pattern-generator.vercel.app`. This is your **frontend URL**.

The app opens now, but making a pattern won't work yet. The backend still only trusts `localhost`. The next step fixes that.

---

## Step 4: Let the frontend talk to the backend (back on Render)

1. In Render, open your `crochet-backend` service → **Environment**.
2. Edit `CORS_ALLOWED_ORIGINS` and paste your frontend URL:

   ```
   https://crochet-pattern-generator.vercel.app
   ```

   - It must match exactly what's in the browser's address bar: `https://`, no trailing `/`, no path.
   - To allow more than one site, separate them with commas, e.g. `https://crochet-pattern-generator.vercel.app,http://localhost:5173`.
3. Click **Save Changes**. Render restarts the backend with the new value (about a minute).

---

## Step 5: Try it

1. Open your frontend URL.
2. Click **Make the pattern**. The first time, wait up to a minute (see the next section).
3. Save a design, reload the page and check it's still in **My patterns**. That proves the database works.

### Free backends fall asleep

Render's free plan puts the backend **to sleep after about 15 minutes without visitors**. The next request wakes it, which takes **about 30 seconds** (sometimes up to a minute). During that time, making a pattern or opening the library can fail with "Couldn't reach the server". Wait a moment and try again. After that it's fast until it falls asleep again.

Neon's free database also pauses when idle, but it wakes in about a second, so you won't notice.

To avoid the wait, upgrade the Render service to a paid instance, which never sleeps.

---

## Installing it on a phone

The app is a PWA (Progressive Web App), so it can live on your home screen like a regular app:

- **iPhone / iPad (Safari):** open your frontend URL → tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome):** open your frontend URL → tap the **⋮** menu → **Install app** (or **Add to Home screen**).
- **Desktop (Chrome / Edge):** click the install icon at the right end of the address bar.

**Offline crocheting:** once you've made a pattern and opened **Crochet mode** while online, Crochet mode keeps working without a connection. You can count rounds on the train or anywhere without signal. Your place is saved on the device. Making a new pattern and saving to your library need the internet (and the backend).

When you deploy a new version, the app updates itself the next time it's opened online.

---

## Updating the app later

Push to `main` on GitHub. Render and Vercel both notice and redeploy automatically.

- If you change `VITE_API_URL` on Vercel, **redeploy** the frontend afterwards (Deployments → **⋯** → **Redeploy**). The value is baked in when the app is built, so changing it alone does nothing.
- If your frontend address changes (for example, you add your own domain on Vercel), update `CORS_ALLOWED_ORIGINS` on Render to match.

---

## All the environment variables

| Where | Key | Example | Notes |
|---|---|---|---|
| Render | `DATABASE_URL` | `jdbc:postgresql://ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require` | JDBC format, no username or password inside |
| Render | `DATABASE_USERNAME` | `neondb_owner` | From the Neon connection string |
| Render | `DATABASE_PASSWORD` | `AbC123xyz` | From the Neon connection string |
| Render | `CORS_ALLOWED_ORIGINS` | `https://crochet-pattern-generator.vercel.app` | Comma-separated. Wildcards such as `https://*.vercel.app` also work, but they let *any* Vercel site call your API |
| Render | `DATABASE_POOL_SIZE` | `5` | Optional. Max database connections (default 5) |
| Render | `PORT` | (set by Render) | Don't set this yourself |
| Vercel | `VITE_API_URL` | `https://crochet-backend.onrender.com` | No `/api`, no trailing `/`. Redeploy after changing it |

Running locally, you don't need any of these. The defaults match `docker-compose.yml` and `http://localhost:8080`.

---

## Troubleshooting

**Making a pattern says "Couldn't reach the pattern server".**
- The backend may be asleep. Wait 30–60 seconds and try again.
- Open `https://YOUR-BACKEND.onrender.com/api/shapes` directly. If that doesn't load either, check the Render log.
- If it does load, check `VITE_API_URL` on Vercel (spelling, `https://`, no `/api`), then redeploy the frontend.

**The browser console (F12 → Console) shows a red "CORS" error.**
`CORS_ALLOWED_ORIGINS` on Render doesn't match your frontend's address. Copy the address straight from the browser's address bar, without the trailing `/`, save, and wait for Render to restart.

**The Render log shows `Connection refused`, `password authentication failed` or `The connection attempt failed`.**
- `DATABASE_URL` must start with `jdbc:postgresql://` and must not contain the username or password.
- Check for spaces at the start or end of the username and password.
- Make sure it ends with `?sslmode=require`. Neon only accepts secure connections.

**The Render log shows `Out of memory` or the service keeps restarting.**
The free plan has 512 MB. The image already sizes Java to fit, so this is rare. If it happens, try **Manual Deploy** → **Clear build cache & deploy**, or move to a larger instance.

**The installed app shows an old version.**
Close it completely and open it again while online. It fetches the update in the background and uses it on the next launch.

---

## Good to know before sharing it widely

Saved designs belong to an anonymous id that each browser makes for itself. There are no accounts or passwords. That's fine for you and friends, but anyone who learns that id can see that browser's library, and clearing browser data loses access to it. See "Known limitations" in the README for how accounts could be added.
