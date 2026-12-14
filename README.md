# Kalaam Telecom Proposal Studio

A working demonstration of an automated proposal generator for Kalaam Telecom's standard products, prepared by Soothsayer Analytics. An account manager goes from a CRM opportunity to a branded, validated, approved and versioned PDF proposal in English and Arabic, typically in under two minutes.

Three principles are visible on every screen:

- **Select, don't type.** Customer data comes from the CRM and is locked.
- **Rules price it.** Prices come from a governed price book and written rules, never from a person typing a number.
- **The template lays it out.** One locked, versioned template renders every document, so every proposal looks the same.

Exceptions route to the right approver automatically, and every change is versioned and audited.

> Customers, people, prices, SLAs and terms are illustrative. Kalaam Telecom's catalog, price book, rules and templates replace them in delivery. The app and every PDF carry "Demonstration" labels.

## What is in the demo

| Area | Route | What it shows |
|---|---|---|
| Home | `/` | CRM opportunities at Proposal stage, assisted intake entry, pipeline, recent proposals |
| Wizard | `/proposals/[id]/edit?step=1..7` | Customer, Sites, Services, Commercials, Content, Review (preflight D1 to D8), Generate |
| Assisted intake | `/intake` | English and Arabic email parsing into a draft. Rules engine by default, optional language model |
| Proposal detail | `/proposals/[id]` | Overview, versions with field-level diff, approvals, documents (regenerate from snapshot), audit log |
| Approvals | `/approvals` | Role-aware inbox with approval chain, reasons, changes since the last version, 4-hour target |
| Analytics | `/analytics` | One tile per success criterion C1 to C5 with definitions |
| Readiness | `/readiness` | Nine departments, acceptance checklists, sign-off |
| Scope | `/scope` | Traceability of every scope item with "Show me" deep links |
| Help | `/help` | Role guides, guided tour, FAQ, training plan, printable quick reference |
| Admin | `/admin/...` | Catalog, price book, approval matrix (editable, logged), rules, clause library, templates |

APIs: `GET /api/crm/opportunities`, `GET /api/crm/accounts/[id]`, `.../contacts`, `.../installed-base`, `GET /api/coverage?block=NNN`, `POST /api/intake`, `POST /api/pdf`.

## Run locally

Requirements: Node 22 or later, and a local Chrome or Chromium for PDF rendering.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. The PDF route finds a local Chrome automatically. If it does not, point it at one:

```bash
CHROME_EXECUTABLE_PATH="/path/to/chrome" npm run dev
```

## Quality gates

```bash
npm run gates
```

That runs the TypeScript check, ESLint, the unit tests (golden totals, rules R01 to R20, approval routing, status machine, fingerprint, i18n parity, intake parser) and the style check. End-to-end tests need a production build:

```bash
npm run build && npm run test:e2e
```

To test a deployed URL instead:

```bash
BASE_URL=https://your-deployment.vercel.app npm run test:e2e
```

The golden PDF check renders all three scenarios in English and Arabic through `/api/pdf` and checks every golden total in the PDF text (needs poppler's `pdftotext`):

```bash
BASE_URL=http://localhost:3100 node scripts/golden-check.mjs golden-out
```

## Deploy to Vercel

```bash
vercel link --project kalaam-proposal-studio
```

```bash
vercel deploy --prod
```

The PDF function settings are in `vercel.json` (memory and 60 second duration) and `next.config.ts` (Chromium packages kept external, fonts traced into the function). No environment variables are required.

Optional environment variables:

| Variable | Purpose |
|---|---|
| `CRM_ADAPTER` | `mock` (default). `dynamics` and `salesforce` select the stub adapters that document the integration path. |
| `INTAKE_ENGINE` | `rules` (default), `anthropic` or `azure` |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | For `INTAKE_ENGINE=anthropic`. The model defaults to `claude-opus-5-5`. |
| `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT` | For `INTAKE_ENGINE=azure` |
| `NEXT_PUBLIC_BRAND_LOGO` | Path to a logo in `public/brand/` (see below) |

**Deployment Protection:** if Vercel Authentication is enabled for the project, the client is asked for a Vercel login. Turn it off for production (Project Settings, Deployment Protection) or share a protection bypass link before the meeting.

## Reset the demo

All state lives in the browser (localStorage). Open the user menu (initials in the top right) and select **Reset demo**. It restores the seeded state: 40 labelled sample proposals and no live proposals.

## Swap in Kalaam Telecom brand assets

1. Colors: edit `src/brand/tokens.css`. The app and the proposal document read every color from these variables.
2. Logo: put the approved file in `public/brand/` (for example `logo.svg`) and set `NEXT_PUBLIC_BRAND_LOGO=/brand/logo.svg`. Until then a text wordmark in the primary color is used. No Kalaam Telecom artwork is copied into this demo.
3. Fonts: replace the woff2 files in `src/pdf/fonts` and the names in `src/app/layout.tsx` and `src/pdf/render.ts`.
4. Template version: bump `data/templates.json` so every new document records the new version in its footer.

## Enable the language model intake

Set `INTAKE_ENGINE=anthropic` and `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) in the Vercel project, then redeploy. The intake screen shows "Extracted by language model" when the model produced the result. The model output must validate against the same schema as the rules engine. Invalid output or a refusal falls back to the rules engine, and the badge says so. The model never sets prices, never creates customers and never writes text into the document.

## Project layout

```
data/                  governed reference data: catalog, price book, rules, matrix, clauses, templates, coverage, CRM, sample history
src/lib/engine/        pure TypeScript engine: money, pricing, rules, approvals, preflight, status, versioning, fingerprint
src/lib/crm/           CRM adapter interface, mock adapter, Dynamics and Salesforce stubs
src/lib/intake/        English and Arabic parsers, CRM matcher, prefill, optional LLM adapter
src/pdf/               ProposalDocument (one component for preview and PDF), print.css, diagrams, Chromium renderer, fonts
src/i18n/              en.json and ar.json with identical keys
src/brand/tokens.css   brand tokens
scripts/               style check, golden PDF check, snapshot and sample-history generators
tests/unit, tests/e2e  vitest and Playwright suites
```

Judgment calls are recorded in `DECISIONS.md`.

---

# Presenter script (about 15 minutes)

Before the meeting: open the production URL in Chrome or Edge, select **Reset demo** in the user menu, and keep the role switcher (top bar) in view. Stay on Account Manager unless a step says otherwise.

## Opening (1 minute)

- "Today proposals are built by hand in Word and Excel, which causes inconsistent formatting, errors and slow turnaround."
- Three principles: **select, don't type. Rules price it. The template lays it out.**
- Point at the footer line: everything is illustrative, and Kalaam Telecom's real catalog, rules and templates replace it in delivery.

## Scenario A: new customer, Managed DIA, the speed run (3 minutes)

1. On **Home**, select **Start proposal** on "Head office internet with resilience" (Tylos Crest Capital). The stopwatch starts in the top bar.
   *Talking point (C1): the clock measures active time from this click to the first PDF.*
2. **Step 1 Customer:** hover a **CRM** badge to show the source field and last sync. Try typing in a locked field. Show **Request a CRM correction**.
   *Talking point (C3, D1): customer data cannot drift from the system of record.*
3. **Step 2 Sites:** add **Head Office · Block 346**. The badge shows **On-net · 10 working days**.
4. **Step 3 Services:** switch on Managed DIA, choose **DIA 100 Mbps**, **Premium** service level, keep the managed router, add one **/29 block**, switch on **DDoS** and **5G backup**. Briefly choose DIA 50 to show DDoS is not allowed (R01), then go back to 100.
5. **Step 4 Commercials:** term **36 months** (price book term pricing, installation waived automatically). Set discount **3%**. The scale shows "No approval". Live quote: net MRC BHD 1,149.692, TCV incl. VAT BHD 45,571.796.
   *Talking point (D2, D3): nobody typed a price. Preflight recomputes every total independently.*
6. **Step 5 Content:** recommended text is pre-selected. Show the live preview.
7. **Step 6 Review:** every check passes, grouped by defect class D1 to D8. Select **Generate PDF**.
8. **Step 7 Generate:** read out the stopwatch toast ("Proposal ready in ..."). Open the PDF. Show the footer (template KT-TPL-STD 3.2, clause library KT-CL 2.4, page X of Y) and the fingerprint on the last page.
   *Talking point (C2): every document is rendered by the same locked template and carries its fingerprint, so any document can be traced and reproduced.*

## Scenario B: existing customer, 6-site Managed SD-WAN, governance (6 minutes)

1. Open **Assisted intake** from Home. The Qalali Medical Centers sample is selected. Select **Extract**. Hover the rows to highlight the source phrases. Point at the badge "Extracted by rules engine".
   *Talking point: AI helps with intake, rules set the prices, the template sets the layout. Intake never creates a customer.*
2. Select **Use these details**. The stopwatch starts.
3. **Step 2 Sites:** Budaiya Clinic shows **Off-net · 45 working days** (R14).
4. **Step 3 Services:** at Muharraq Clinic, switch on **Managed router**. Rule **R02** blocks it: "The SD-WAN edge terminates the circuit. Remove the managed router." Switch it off again.
5. **Step 4 Commercials:** the discount is 10% from the email. The live quote shows the **SD-WAN and DIA bundle** line and three required approvals: Service Delivery, Head of Enterprise Sales, Commercial Finance.
6. **Step 6 Review:** select **Submit for approval**. The stopwatch shows **Paused, awaiting approval**.
   *Talking point (C1): waiting for a person is not tool time. It is measured separately as approval turnaround (C5).*
7. Switch role to **Service Delivery**, open **Approvals**, comment "Feasible via partner last mile, 45 working days." and **Approve**.
8. Switch to **Head of Enterprise Sales**. Show the margin (Internal badge). Comment "Approve up to 8% given the 36-month term." and **Request changes**.
9. Switch back to **Account Manager**. Open the proposal (Approvals, Changes requested, **Open to revise**), select **Revise as v1.1**, set the discount to **8%**, go to Review and **Submit for approval**.
10. Switch to **Head of Enterprise Sales**: the chain shows Service Delivery **Carried forward** (inputs unchanged) and the change since v1.0 (discount, net MRC, TCV). **Approve**. Switch to **Commercial Finance** and **Approve** (TCV still above BHD 150,000, margin about 42%).
11. Switch to **Account Manager**, open the proposal, **Generate PDF**. TCV excl. VAT BHD 155,595.244.
12. On the proposal page, open **Versions** and compare v1.0 to v1.1. Open **Audit log**.
   *Talking point (S5): versions, diff, immutable sent versions and a full audit trail.*

## Scenario C: renewal, upgrade and SIP cross-sell, Arabic output (3 minutes)

1. On Home, select **Start proposal** on "Renewal, bandwidth upgrade and SIP voice" (Sadaf Coast Hotels).
2. **Step 1:** the installed base shows DIA 50 ending in 45 days with **R20 renewal due**. Select **Add renewal line**, then **Add renewal line** on the site card.
3. Change the bandwidth to **DIA 200 Mbps** (line type becomes Upgrade, no installation charge). Choose **Premium**. The managed router is continued.
4. Switch on **SIP Trunk**: 30 channels, one block of 100 numbers, port **40** numbers. The PBX is SIP-enabled from the CRM.
5. **Step 4:** term **24 months**, discount **5%**. TCV incl. VAT BHD 46,259.128, no approval.
6. **Step 5:** output language **Both**. Switch the preview to AR.
7. **Step 6:** Generate. **Step 7:** show the Arabic and English PDFs side by side in their tabs.
   *Talking point (S1): one template, two languages, right to left for Arabic, Western digits, the same fingerprint.*

## Close (2 minutes)

- **Analytics:** one tile per success criterion (C1 to C5), each with its proposed definition. Sample data is labelled. The quote-to-close baseline is "To be measured with Kalaam".
- **Readiness:** nine departments, each with an acceptance checklist. 100% acceptance means all nine sign off (C4).
- **Scope:** every item in Kalaam Telecom's scope document, with a "Show me" link to the exact screen.
- Say plainly: customers, prices and terms are illustrative. In delivery, Kalaam Telecom's catalog, price book, rules and templates replace them, and the CRM adapter connects to Kalaam Telecom's CRM.
