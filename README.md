# ONE.A Workflow — Marketing Agency internal workspace

0-budget real-team build: **Cloudflare Pages (free hosting) + Supabase (free backend)**.
Roles: Owner / HR / Account / Content / Graphic.
Features: login, task workflow board, **geofenced check in/out** (check-in only
activates inside the office radius), activity timeline,
group chat (Realtime), Chess / UNO / Shan Koe Mee vs bots.

## Office geofence check-in
- **Check-in** only works physically inside the office radius (default **200 m**,
  to allow for indoor GPS drift). The app shows your live distance to the office
  and keeps the Check In button disabled outside / without a location fix.
- Enforcement is **server-side**: the `check_in` RPC in `schema.sql` re-checks
  distance against `office_settings` and rejects outside check-ins, and RLS
  blocks direct insert/update of your own attendance row, so the RPC cannot
  be bypassed from the browser console.
- **Check-out** is allowed anywhere (people leave from client meetings), but an
  outside / no-location check-out is flagged (`check_out_outside`) for HR.
- The office pin is **not hardcoded**. Owner/HR set it in the app
  (Check In/Out tab → "ဒီနေရာကို ရုံးအဖြစ် သတ်မှတ်မယ်") while standing at the
  office, or type latitude/longitude + radius manually.
- **Privacy:** location is read only at the check-in/out tap moment (and when
  the user opens the Check In/Out tab / taps "Location စစ်မယ်"). There is no
  continuous tracking. Each record stores lat/lng, distance and GPS accuracy
  so HR can see the evidence.
- **Honest limitation:** browser GPS can be spoofed (dev tools, fake-GPS apps).
  This is a practical geofence, not proof of presence — HR sees distance +
  accuracy on every record and can spot suspicious patterns.

> ⚠️ Use a **new Supabase account/project** for this. Do NOT run the schema in the
> existing F5 or ONE.A-website projects (their free slots / public policies are separate).

## Preview right now (demo mode)
Open `index.html` via any static server. While `config.js` still has placeholders,
the app runs in **DEMO mode** (yellow banner, localStorage, role-placeholder users).
Demo data never leaves the browser and is not real team data.
The geofence also works in demo (Owner/HR demo role sets the office pin into
localStorage; your real browser GPS is used for distance). Note browsers only
allow geolocation on `https://` or `http://localhost` — another reason the
real site must be served over HTTPS (Cloudflare Pages does this by default).

```bash
cd one-a-workflow && python3 -m http.server 8080   # then open http://localhost:8080
```

## Real setup (exact steps)

### 1. Create the new Supabase project
1. Sign up / log in at supabase.com with the **new Gmail** (the one the Owner provides).
2. New project → name e.g. `one-a-workflow`, region **Southeast Asia (Singapore)**,
   Free plan. Save the database password somewhere safe (not in chat / not in this repo).

### 2. Create tables + security
1. Dashboard → **SQL Editor** → New query.
2. Paste the whole of `supabase/schema.sql` → **Run**.
   This creates tables, Row Level Security (login-only, role-checked),
   activity triggers, Realtime for chat/tasks, and seed channels
   (#general #content #graphic #account).

### 3. Lock down sign-ups
Dashboard → **Authentication → Providers → Email**: keep Email enabled,
and turn **"Allow new users to sign up" OFF** if available on your plan —
staff accounts are created by the Owner only, nobody self-registers.

### 4. Create the Owner user + profile
1. Dashboard → **Authentication → Users → Add user**: Owner email + a strong password
   (set it in the dashboard; never send passwords in chat). Tick "Auto Confirm User".
2. Copy that user's **UUID**, then in SQL Editor run (replace values):

```sql
insert into public.profiles (id, email, display_name, role)
values ('<OWNER-USER-UUID>', '<owner-email>', '<Owner display name>', 'owner');
```

3. Repeat Add-user + profile insert for each staff member with role
   `hr` / `account` / `content` / `graphic`. After that, the Owner can also
   change roles inside the app (Team tab).

### 5. Connect the frontend
Dashboard → **Project Settings → API**: copy **Project URL** and **anon / publishable key**
into `config.js`:

```js
SUPABASE_URL: "https://<project-ref>.supabase.co",
SUPABASE_ANON_KEY: "<anon-or-publishable-key>"
```

The anon key in frontend code is expected and safe **only because RLS is on**.
Never put the `service_role` key in `config.js` or anywhere in this folder.

### 6. Host free on Cloudflare Pages
1. Create a free Cloudflare account (Owner's email).
2. Workers & Pages → Create → Pages → **Upload assets** (or connect a Git repo later).
3. Upload this folder's contents (`index.html`, `styles.css`, `app.js`, `games.js`, `config.js`).
4. You get a free `*.pages.dev` URL — share that with the team. No domain purchase needed.
   (Optional later: point a subdomain of an existing domain at it, still $0.)

### 7. First-run checklist
- [ ] Owner logs in, sees Team tab
- [ ] **At the office**, Owner/HR opens Check In/Out tab and sets the office
      location ("ဒီနေရာကို ရုံးအဖြစ် သတ်မှတ်မယ်" → Save). Until this is done,
      check-in stays inactive for everyone.
- [ ] Account creates a brief task → assign Content → move through
      Content → Graphic → Review → Approve → Posted
- [ ] Two different logins chat in #general (Realtime, no refresh)
- [ ] Inside the office: distance shows, Check In activates, check in
      (late flag after `WORK_START_TIME`, default 09:00 Yangon), check out
- [ ] Outside the radius (or location permission denied): Check In stays
      disabled with a clear message; check-out from outside is flagged for HR
- [ ] Activity tab shows who did what; filter by person / client / date
- [ ] Play one round of each game; score appears under Game Scores

## Free-tier limits to remember
- Supabase Free: 500 MB database, 1 GB file storage, 200 realtime connections —
  far above a small agency team. A free project **pauses after ~1 week of no use**;
  daily team use prevents that. No automatic backups: export tables occasionally
  (Dashboard → Table Editor → export, or `pg_dump`).
- Big design/video files: keep them in Google Drive and paste the link in the task
  (attachment field) instead of uploading — protects the 1 GB storage.
- Auth emails (password reset) are rate-limited on the built-in sender;
  the Owner can reset a staff password from Authentication → Users instead.

## Files
- `index.html` / `styles.css` — UI (ONE.A Prime #EF4303, black/white, mobile-friendly)
- `app.js` — auth, board, attendance, activity, chat, team, demo mode
- `games.js` — Chess (legal moves + bot), UNO (vs 3 bots), Shan Koe Mee (vs 3 bots)
- `config.js` — Supabase URL/key placeholders + work start time
- `supabase/schema.sql` — tables, RLS policies, triggers, realtime, seed channels
