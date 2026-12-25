# Handyman Estimator

Internal, mobile-first, offline-capable (PWA) estimating tool for handymen and small contractors, with a responsive design (bottom tab bar on phones, sidebar totals on desktop) and light motion that respects `prefers-reduced-motion`. Local-first: all data lives in IndexedDB on the device. No backend required.

**Job types:** pick one when creating a project — Basement finishing (full measurement-driven engine), Painting, Plumbing, Electrical, Camera / security, Appliance install, or General handyman. Non-basement jobs are item-based: enter how many of each work item (e.g. 3 outlets, 1 toilet, 400 sq ft of walls) and the app derives labor hours and a material list (`src/engine/jobs.ts`). Custom labor tasks can be added to any job on the Labor tab.

**Material supply:** every job asks whether you supply materials or just share the list with the homeowner. The material list is always calculated; when the homeowner buys, it is excluded from your price and shown as a shopping list in the client link.

**Pricing:** labor and materials are always two separate prices.
- Labor price = labor + subs + permits/fees, plus overhead, profit and contingency (raised to the minimum job charge).
- Materials price = materials + sales tax + your markup (0 when the homeowner buys).
- Total = labor price + materials price + approved change orders. Final agreed labor and materials prices can be set separately after bargaining.

**Stack:** Vite + React + TypeScript + Tailwind, Dexie (IndexedDB), ExcelJS (client-side .xlsx), Zod, Vitest, vite-plugin-pwa.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # golden + behaviour tests (engine, storage, Excel)
npm run build      # type-check + production build into dist/
```

## Architecture

```
src/engine/      Pure TypeScript, zero UI/DOM dependencies
  config.ts      EVERY constant: sections, productivity, rates, spacings, allowances
  types.ts       Inputs (+ Zod schema), Project, CatalogItem, defaults, sample (golden) inputs
  derive.ts      Derived quantities (doors, wall area, lights, circuits, fixtures ...)
  rules.ts       Named quantity rules, one per catalog key -> {qty, reason, price?, pack?}
  materials.ts   Catalog + rules + per-project overrides -> lines; totals; return list
  labor.ts       Task hours from drivers, scenario/assist, roles, flat-price subs, duration
  summary.ts     Separate labor price and materials price, agreed prices, deposit and schedule
  jobs.ts        Item-based job definitions (painting, plumbing, electrical, cameras, appliances, general)
  notes.ts       Warnings, assumptions, exclusions, Ohio code notes (basement)
src/data/catalog.seed.json   Price book seed, converted from Basement_Material_List.xlsx (+ new sections)
src/storage/     Repository interface, Dexie implementation, backup/restore (Zod-validated)
src/export/      Excel workbook builder (formulas), Web Share, CSV price book
src/screens/     Dashboard, Project (Inputs | Materials | Labor | Summary), Price book, Labor settings, Settings
src/ui/          Mobile-first primitives (44px targets, inputmode="decimal")
supabase/schema.sql          OPTIONAL cloud schema + RLS (not used by default)
scripts/convert-xlsx.mjs     Regenerates the seed from the spreadsheet
.github/workflows/deploy.yml Test + build + deploy to GitHub Pages (and optionally Cloudflare Pages)
```

Data flow: `Project` (inputs + per-line overrides + labor state + business) → `estimate()` → `{lines, totals, labor, summary, warnings...}`. Everything recomputes live in a `useMemo`; edits auto-save to IndexedDB after 400 ms.

### Adding or changing a quantity rule
1. Add (or edit) the item in `scripts/convert-xlsx.mjs` (`EXTRAS`) and run `npm run seed`, or add it in the Price book screen.
2. Add `def('your_key', (c) => r(qty, 'reason string'))` in `src/engine/rules.ts`.
3. Constants belong in `config.ts`.

## Deploy for free

The app uses **hash routing** and a **relative base (`./`)**, so the same build works at `https://user.github.io/repo/` and at the root of a Cloudflare Pages domain with no changes. To force an absolute base, set `VITE_BASE=/repo/` at build time.

### GitHub Pages
1. Create a GitHub repo and push this project to the `main` branch.
2. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
   Then add a repo variable `DEPLOY_GITHUB_PAGES` = `true` (**Settings → Secrets and variables → Actions → Variables**); the Pages deploy job is skipped without it.
3. Push to `main`. `.github/workflows/deploy.yml` runs tests, builds, and deploys. Your URL is shown in the workflow summary (`https://<user>.github.io/<repo>/`).

### Cloudflare Pages (option A: dashboard, no CI needed)
1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**, pick the repo.
2. Build command `npm run build`, output directory `dist`, environment variable `NODE_VERSION=22`.
3. Deploy. No base-path setting is needed.

### Cloudflare Pages (option B: from the GitHub Action)
Create a Pages project once, then add repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` and a repo **variable** `CLOUDFLARE_PAGES_PROJECT` (the project name). The `deploy-cloudflare-pages` job only runs when that variable is set.

### Install on a phone
Open the URL in Chrome/Safari → **Add to Home Screen**. After the first load the app works offline.

## Final agreed price
Clients bargain. Summary (or the price card in the sidebar) → **Set agreed price** records the number you actually shook hands on, using quick chips (−5%, −10%, round down) or any amount. The app shows the discount and **your profit after the discount**, and warns if it drops below cost. You're also asked for it when a job moves to **Won / In progress**. Once set, it drives the payment schedule, payments tracking, the dashboard and the client link. Change orders are added on top. **Use quote** clears it.

## Quote type: labor only vs labor + materials
The top of **Inputs** asks whether the quote includes materials.
- **Labor + materials** (default): you buy the materials. Their cost, sales tax and materials markup are part of the price.
- **Labor only**: the client buys the materials. Materials, tax and markup are left out of the price, but the materials list is still calculated. The client link turns it into a shopping list with quantities, store links and an estimated budget. The print view and Excel export label the materials "purchased by client, not included in price". Permits and disposal stay in your price.

## Labor rates
Labor tab → **Your hourly rates**: one row per trade with −/+ steppers. Changes apply to this job only (marked "this job"). **Save as my defaults** makes them the default for new jobs, and **Use defaults** reverts. Global defaults live in **Labor settings**. Speed and productivity tuning sits under "Advanced".

## Materials: add / remove
Every line has a trash button. Auto-calculated lines can be restored any time from **Removed items**, and every removal shows an **Undo** toast. **Add item** picks from the price book or creates a custom line (name, section, qty, unit, price, buffer, note), optionally saving it to your price book for future jobs.

## Client links (PIN-protected, read-only)
The PIN is the last 4 digits of the client's phone. The data is compressed and AES-GCM encrypted in the browser with a key derived from the PIN, and travels inside the link (`#/share/<token>`), so no server is needed.
- **Payments tab → Client payment tracker**: a read-only page with contract total, paid vs remaining, milestone timeline and payment history. **Generate & open** opens it in a new tab; copy/WhatsApp/SMS/email buttons send it. The link is a snapshot, so re-send it after recording a payment.
- **Summary → Client link**: full estimate plus shopping checklist and payments.

**A 4-digit PIN can be brute-forced offline by anyone holding the link; treat it as a convenience gate, not security.** Client views never include buffers, markup, overhead or profit.

## Payments tab
For Won / In progress jobs: record payments (one-tap chips for the next milestone or the full balance), see the progress ring and milestone status, and log hours by job section against the estimate. Set **Final approved labor cost** on the Labor tab to replace the estimated labor + subs everywhere.

## Back up your data (important)
Data is stored only in this browser/device. **Settings → Export backup** downloads a JSON with projects, photos (as data URLs), the price book and labor settings. Restore with **Import (merge)** or **Import (replace)**. Export regularly (clearing browser data or uninstalling the PWA deletes everything). Backups are validated with Zod on import.

## PIN lock
Settings → PIN lock. **This is a convenience only, not real security**: the salted hash sits in the same browser storage and anyone with device/browser access can bypass it. Use your phone's own lock for real protection.

## Deploy on Vercel
1. Push the repo to GitHub, then Vercel -> **Add New -> Project -> Import** `srini2992/handyman-calculator`.
2. Framework preset **Vite** is detected (`vercel.json` already sets build `npm run build`, output `dist`). No base-path setting is needed (relative base + hash routing).
3. Add environment variables (below) if you want cloud sync, then **Deploy**. Without them the app runs local-only.

## Supabase cloud sync
Implemented in `src/storage/supabaseRepo.ts` (same `Repository` interface as the local store). It switches on automatically when both env vars are present at build time.
1. Create a Supabase project. **Authentication -> Providers -> Email: turn off "Allow new users to sign up"**, then **Authentication -> Users -> Add user** (your email + password).
2. **SQL editor**: run `supabase/schema.sql` (tables, private `project-photos` bucket, row-level-security so every row belongs to `auth.uid()`).
3. **Project Settings -> API**: copy the Project URL and the **anon public** key. In Vercel add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`; for local dev copy it to `.env.local`). Never use the service_role key. Redeploy.
4. Open the site and sign in. To move existing local data: in the old (local) build use **Settings -> Export backup**, then sign in to the cloud build and **Import (merge)**.
Notes: cloud mode needs a connection (the app shell is still cached offline); the client share link (`#/share/...`) needs no login or database.

## Switching on Supabase later (optional)
The UI talks only to the `Repository` interface (`src/storage/repository.ts`).
1. Create a Supabase project, **disable public sign-ups**, and create your own user.
2. Run `supabase/schema.sql` in the SQL editor. It creates `projects`, `catalog_items`, `app_settings`, `photos` plus a private photo bucket, with **row-level-security policies that restrict every row to `auth.uid()`**.
3. `npm i @supabase/supabase-js`, implement `SupabaseRepository implements Repository` (map each method to the tables; store the whole `Project` object in `projects.data`), and export it from `src/storage/dexieRepo.ts` instead of `new DexieRepository()` (e.g. when `VITE_SUPABASE_URL` is defined). Use the anon key only; never ship the service-role key.
4. One-time migration: use Export backup, then call your repository's `importAll`.

## Excel export
Sheets: **Summary, Materials, Labor, Notes**. Materials has the exact 15 columns, real formulas (`=ROUNDUP(D*(1+E),0)`, `=F*H`, `=D*H`, `SUMIFS` section totals), clickable hyperlinks, frozen header, filters, Arial, currency formats, blue inputs. *Client copy* drops Price basis, Buffer %, Cost if Buffer Returned, drops Include=N lines, and rolls markup/overhead/profit/contingency into the displayed prices. **Share** uses the Web Share API with the file on supported phones, otherwise downloads and offers email/WhatsApp/SMS text links. **Print / PDF** uses print CSS.

## Assumptions I made
1. **Doors:** your rule gives 3 x 30 in. for the sample, but the sheet and golden test need 4 x 30 in. + 1 x 36 in. I add one 30 in. door when a bar is present (`doors30 = full + half + storage + 1 + (bar ? 1 : 0)`). Override on Inputs → Advanced.
2. **Blocking** line = `ceil(LF/6)`; the extra media/bar blocking (+4 each) sits in the Media Room Build / Bar sections instead, which keeps the Framing line within 3% of the sheet (41 vs 40).
3. **"Already framed" / "None" perimeter:** perimeter framing and the perimeter wall-area term are excluded (per your rule); receptacles and insulation still follow the perimeter unless it is "None".
4. **Wall/ceiling sheet length (item 10):** two inputs, 4x8 or 4x12, walls default 8 ft, ceiling default 12 ft. MR/mold-tough area is kept constant (8 sheets of 4x8 per full bath, 4 per half) and converted to 4x12 sheets. Joists at 24 in. OC automatically swap to 5/8 in. sag-resistant ceiling board.
5. **Buffer:** catalog buffers from the sheet (0% for cable/mud/tape/pipe etc.). "Buffer % override" in Advanced replaces the buffer on returnable items only. The 10% on 1-gang boxes *is* the "+10%" in your rule (not applied twice). GFCI heads are `recCircuits + 1` plus the sheet's 17% buffer, as in the sheet.
6. **Laminate:** sold by carton (default 20 sq ft); Qty to Buy rounds up to whole cartons. Waste % is an input (default 10%).
7. **Poly sheeting** follows your rule `ceil(floorArea/1000) + 1` (3 rolls for the sample vs 1 in the sheet).
8. **Where rules and the sheet differ** (e.g. dimmers 7 vs 10, single-pole switches 3 vs 6, AFCI 20 A 4 vs 5, since the rules count 5 receptacle circuits where the sheet has 6), I followed your written rules; the golden test only asserts the quantities you listed (+/-5%).
9. **Permits & Disposal (section 14)** and other allowances are **not taxed** and not marked up as materials; they appear on their own Summary line. Fixtures are in section 18, HVAC 15, paint/trim/handrail 16, tile 17.
10. **Tools, rentals and PPE** from the sheet were dropped. Poly sheeting and trash bags moved to Site Consumables.
11. **Totals:** `base = materials + tax + materials markup + labor + subs + permits`; overhead = % of base; profit = % of (base + overhead); contingency = % of base; approved change orders are added at their price; minimum job charge applies as a floor. Markup is applied to pre-tax materials.
12. **Labor:** "3 h per breaker set" is interpreted as one set per 4 circuits; plumbing = 8 h per fixture + 4 h; electrical, plumbing and HVAC are subcontract by default (editable), everything else is self-performed. Helper/owner assist slider scales the default reductions (0% = none, 100% = 40/30/25/35%). Duration excludes subcontractor time.
13. **Default scope:** paint, trim and HVAC are ON; tile, owner-supplied fixtures, stair rail, dehumidifier are OFF (listed under Exclusions until added). The moisture flag adds a $350 allowance, radon a $25 kit, each egress window $2,800; sump/waterproofing is flag-only.
14. **Prices** for the new items (insulation, bar, media build, HVAC, paint, trim, tile ...) are my own Dec 2026 estimates; review them in the Price book. Home Depot / Lowe's links are search links only; paste exact product URLs per line if you want them.
15. **Versioning** = duplicate within the same family ("Quote v2"); the Dashboard "Duplicate" starts a new family. Photos are compressed to <=1600 px JPEG and stored in IndexedDB.
16. The Supabase adapter is provided as SQL + instructions only (no extra dependency by default).
17. **Buffer policy (v2):** catalog buffers are capped at 15%, and any line with qty needed under 10 gets 0% buffer (so 3 boxes does not become 5). 1-gang boxes/plates no longer double-count devices placed in 2-gang boxes. 14/3 wire removed. You can still override any line's buffer.
18. **Section names** no longer show an index number. **Ready-made bar**, **LVP 9"/13" (Home Depot, Lowe's, Costco, BestLaminate)** and **glue-down carpet tiles + adhesive (300 sq ft/gal)** use estimated prices; Costco, Wayfair, IKEA, Amazon links are search pages (BestLaminate opens a web search). Review prices in the Price book.
19. **Optional media equipment** (projector, screen, receiver, speakers, ...) appears only when the media room is on; you enter qty and price per item.
