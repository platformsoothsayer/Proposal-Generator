# Decisions

Judgment calls made while building Kalaam Telecom Proposal Studio, with the reason for each. Where the brief was ambiguous, the choice keeps the demo truthful, deterministic and consistent with the rest of the brief.

## Platform and framework

| # | Decision | Reason |
|---|---|---|
| 1 | Next.js 16.5.0 (latest stable at build time), React 19.3.1, TypeScript strict, exact versions pinned. | Brief section 19. |
| 2 | Cache Components and Partial Prefetching (on by default in the Next.js 16.5 scaffold) are **off**. | The app is client-state driven (zustand persisted to localStorage), and Cache Components forbids `export const runtime = "nodejs"`, which the brief requires on the PDF route. |
| 3 | shadcn/ui components are written by hand on `radix-ui`, in the same style the shadcn CLI generates. | The shadcn registry host is blocked by this build environment's network policy. Components live in `src/components/ui`. |
| 4 | Fonts: IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono, loaded with `next/font/local` from `src/pdf/fonts`. The same woff2 files are embedded as base64 in the PDF. | One font source for app and PDF, no runtime dependency on Google Fonts, works on Vercel and offline. Files come from the `@fontsource` packages (OFL licence text in `src/pdf/fonts/OFL-LICENSE.txt`). |
| 5 | PDF: `puppeteer-core` 26.0.0 with `@sparticuz/chromium` 158.0.0. | `@sparticuz/chromium` tracks Chromium majors, and puppeteer-core 26.0.0 targets Chrome 158.0.8127.91. Local development uses a local Chrome via `CHROME_EXECUTABLE_PATH` (auto-detected when unset). |
| 6 | **PDF render path: `react-dom/server` inside the route handler (primary path).** The DOM-serialization fallback in section 20 was not needed. | `renderToStaticMarkup` works in a Next.js 16.5 route handler via dynamic import. |
| 7 | One browser per warm function instance (module-level promise), one page per request, closed after use. JavaScript stays enabled in the print page, but the HTML contains no scripts. | Section 20. `document.fonts.ready` is awaited through `page.evaluate`, which needs JS enabled. |
| 8 | `vercel.json` sets 1769 MB and 60 s for the PDF function. | Section 20. On the Hobby plan Vercel may ignore or cap the memory setting. See the deploy notes below. |

## Engine and data

| # | Decision | Reason |
|---|---|---|
| 9 | Money is integer fils everywhere. Rates are basis points (1500 = 15%). One rounding function `roundHalfUp` (half away from zero for negatives, so a negative bundle line equals minus the positive amount). | Section 6. All golden totals in section 9 match to the fil (tests in `tests/unit/golden.test.ts`). |
| 10 | Rules are data in `data/rules.json` (ID, severity, defect class, owner, message, parameters). Each rule names a `check` that maps to one registered evaluator in `src/lib/engine/rules.ts`. | Keeps text, severity, class, owner and thresholds governed as data, without building a general expression language. Unknown checks throw at evaluation. |
| 11 | Preflight D3 recomputes every total with a second implementation in **BigInt** that re-derives unit prices from the price book, independently of the pricing module. D2 looks up each unit price again from the price book. | Section 12 asks for a second implementation path. |
| 12 | Approval bands follow the matrix literally: above 12% to 20% routes to the CCO and Commercial Finance (not also the Head of Enterprise Sales). | Section 8.1. |
| 13 | Approvals are sequential in the stated order. Only the current step is actionable, and the next approver sees the item once the previous step is done. | Section 8.2 gives an order. |
| 14 | Carry-forward uses a **trigger key**: the exact inputs that caused each approval (for example `offnet=S6@549`, `discount=1000`, `tcv=152377924`). An approval carries forward when the previous version approved the same role with the same key. | Scenario B: Service Delivery carries forward (off-net site unchanged), while Head of Enterprise Sales (discount changed) and Commercial Finance (TCV changed) are requested again. |
| 15 | **Reject** sets the proposal to "Changes requested" with the approval marked Rejected. The account manager revises as a new minor version, and every approval with changed inputs is requested again. | The status list in section 15.1 has no "Rejected" status, and a rejected approval is not a lost deal. |
| 16 | A version is **sealed** at submission (or at generation when no approval is needed). Its issue date is the sealing date, and the validity runs 30 days from it. Generating after approval renders that sealed snapshot. | The approved content is exactly what is printed. Regeneration gives the same fingerprint. |
| 17 | The fingerprint is a pure-JS SHA-256 over canonical JSON (sorted keys) of the snapshot. Internal cost and margin are **not** in the snapshot. | Same result in the browser, on the server and in tests, and margin can never reach a PDF. |
| 18 | The footer on every page comes from Chromium's `footerTemplate` (reference, version, page X of Y, template, clause library, Confidential, demonstration line). The fingerprint and price book appear in a **document control block at the end of the last page**. | Chromium footer templates cannot tell which page is the last one. The block sits at the bottom of the acceptance page, the last page. |
| 19 | Identical lines at several sites are grouped in the commercial tables (for example 5 x 702.000 = 3,510.000 with the five clinics listed). The site schedule lists every site. | Matches the golden presentation in section 9 and keeps multi-site tables readable. |
| 20 | SIP R10 "existing numbers" means Kalaam Telecom numbers already on the account (`existingKalaamNumbers`). Numbers at another operator are the ones to port. | Ported numbers need Kalaam Telecom DID capacity to land on. |
| 21 | The installed DIA at Qalali HQ counts as the SD-WAN underlay and toward the bundle. It stays in place (no line in the proposal), because its contract runs 14 more months. | Section 9, Scenario B. |
| 22 | The SD-WAN hub edge size is defaulted to Large (rule R04). Branch edges are sized from the underlay bandwidth. | R04 and R05. |
| 23 | R04 findings are shown once, at the top of Step 3, not under a site. | It is a network-level rule. |
| 24 | R15 (Premium SLA off-net) and D5 (approvals) are **blocks cleared by approval**. They do not prevent submission, but they prevent generation until the approval is granted. | Section 7 R15 "resolved by approval". |
| 25 | Off-net last mile applies whenever a Kalaam Telecom DIA is at an off-net site. The setup NRC applies to new circuits only. Installation (KT-DIA-INS) also applies to new off-net circuits. | Scenario B golden totals waive 5 installations, including Budaiya. |
| 26 | Margin: monthly cost per line is list price before term multiplier x cost ratio x quantity, rounded to the fil. Premium SLA cost is 15% x list bandwidth x 0.20. Margin below 35% is compared exactly in integers. | Section 6.6. Scenario B at 8% gives 42.3%. |
| 27 | "Catalog" uses US spelling in the UI. The brief writes "catalogue", but section 21.3 requires US spelling. | Style rule. |

## Product and UX

| # | Decision | Reason |
|---|---|---|
| 28 | Starting a proposal from an opportunity pre-fills CRM data, contacts (by CRM role) and installed-base sites. Services are selected by the account manager. CRM locations are offered as one-click site chips. | "The account manager only selects." |
| 29 | Background accounts have incomplete CRM records (no VAT number, no billing entity). Their opportunities sit at other stages, so only the three scenario opportunities appear on Home. Starting one shows the D1 blocks truthfully. | Section 10.1: "only the three scenario accounts have complete data". |
| 30 | Approval wait timing: the stopwatch pauses at submission and resumes when the chain ends (all approved, or changes requested). Time spent acting as an approver during the demo is therefore not counted as tool time. A revision continues the same clock until the first PDF. | Section 4.2. |
| 31 | Sample history (40 proposals) is summary-only. Its detail page shows the summary and says that versions, documents and the audit log are not stored for sample records. | Honest labelling. Sample data is always labelled. |
| 32 | Scope "Show me" links create clearly labelled **Scope example** proposals with the same workflow functions (Scenario A draft, Scenario A generated, Scenario B through v1.1 with carry-forward). Examples are not timed and are excluded from analytics. | Deep links need real state, and examples must not fabricate metrics. |
| 33 | C2 is reported as 100% when every issued document was rendered by the locked template current at its issue date. Older sample documents on v3.0 and v3.1 are shown in "template versions in use". | Definition 4.4. |
| 34 | Readiness sign-off: Sales Leadership can be signed by the Head of Enterprise Sales or the CCO. Product Management, Marketing and Brand, and IT have no role in the demo role switcher (section 8.3), so Sales Operations records their sign-off as UAT coordinator. | Section 17 asks for a sign-off action per matching role, while section 8.3 fixes the roles. |
| 35 | Assisted intake maps "a new block of numbers" to one block of 100 DIDs, which matches the Scenario C configuration. Prefill adds a managed router as the default termination device for single-site DIA, and no router at SD-WAN sites. Defaults are listed on screen. | The parser never sets prices. The price book prices the draft. |
| 36 | The optional LLM intake uses the official Anthropic SDK (`messages.parse` with a Zod schema). The model comes from `ANTHROPIC_MODEL` (default `claude-opus-5-5`) at low effort. Invalid output or a refusal falls back to the rules engine, and the UI badge states which engine produced the result. The CRM account match is always done by the deterministic matcher, so a model can never create a customer. The Azure path uses the REST API with JSON mode and the same schema validation. | Section 14. |
| 37 | The Arabic document isolates left-to-right runs (numbers with units, phone numbers, percentages) with Unicode isolates, and codes and amounts are wrapped in `<bdi>`. | Section 13.5. |
| 38 | Arabic translations were prepared for the demo and are marked "Prepared for demo, requires native review" in Admin (not in the PDF). | Section 5.4. |
| 39 | Arabic PDF text checks in tests use poppler's `pdftotext`, which extracts right-to-left text in logical order (pdf.js returns visual order). The golden check compares Arabic words as letter sets, because extraction can reorder letters around the lam-alef ligature. Rendering is checked visually from page images. | Text extraction artifact only. |

## Deploy and verification

| # | Decision or finding | Detail |
|---|---|---|
| 40 | Production URL: https://kalaam-proposal-studio.vercel.app (Vercel project `kalaam-proposal-studio`). | Deployment Protection (Vercel Authentication) was on for all deployments when the project was created. The owner turned it off for production before verification, so the URL works for anyone with the link. |
| 41 | **First production deploy failed PDF rendering:** `@sparticuz/chromium/bin` was not traced into the function. Fixed by adding `./node_modules/@sparticuz/chromium/bin/**/*` to `outputFileTracingIncludes` for `/api/pdf` (first attempt, no switch to `chromium-min` needed). | Found by running the golden PDF check against production. Local builds use a local Chrome, so the issue only shows on Vercel. |
| 42 | The fix was deployed through the Vercel REST API (file upload plus `POST /v13/deployments`), because the access token available in the build sandbox is team-scoped and the Vercel CLI refuses to run without a user account. The result is the same production deployment. `vercel deploy --prod` works normally with a personal login. | Deploy mechanics only. |
| 43 | The Playwright `next()` helper waits for the step URL to change. Over a real network, a second click could fire before the next step rendered. | Test robustness. The product behavior was correct. |

### Production timings (warm and cold PDF requests)

Measured with `scripts/golden-check.mjs` against the production URL on 4 December 2026, end to end from the client (server render time in brackets):

| Request | Time |
|---|---|
| Cold (first request after deploy, Scenario A English) | 5.9 s (5.2 s server, includes Chromium decompression and launch) |
| Warm, English | 0.57 to 0.65 s (0.48 to 0.51 s server) |
| Warm, Arabic | 0.63 to 1.14 s (0.52 to 0.60 s server) |

All six production PDFs (three scenarios, English and Arabic) contain every golden total, the fingerprint, the template version, the page numbering and the demonstration footer. The English PDFs contain no em dashes, en dashes or semicolons. The full Playwright suite (7 tests) passes against production, and Lighthouse accessibility is 100 on Home, 100 on wizard step 1 and 96 on wizard step 5.
