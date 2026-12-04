# Member 1 work plan: Plan module + Login

Owner: Member 1 · Module: Plan (Business Planning) · Shared duty: login, PIN, guest mode
Budget from the team plan: 48 to 55 hours · Reviewer of your PRs: Member 4 · You review: Member 2

---

## 1. What is already built in this package

| # | Feature | Files | Status |
|---|---------|-------|--------|
| 1 | Login: register, log in, guest, signed token, PIN hashing, 5-try lockout | `api/auth.py`, `public/index.html`, `public/js/api.js` | Done, tested |
| 2 | Plan save/load API with input validation | `api/plan_routes.py` | Done, tested |
| 3 | Idea checker (8 questions, score /100, 3 weakest tips) | `public/plan/idea.html`, `public/js/plan.js` | Done |
| 4 | Plan builder wizard (9 Lean Canvas boxes, examples, tap-to-add chips, summary grid) | `public/plan/builder.html` | Done |
| 5 | Know your market (customer card, up to 3 competitors, "How you are different" card) | `public/plan/market.html` | Done |
| 6 | Startup cost estimator (one-time, monthly, money to start) | `public/plan/costs.html` | Done |
| 7 | Plan polish (compare, keep or reject per box) and 1-page PDF | `public/plan/export.html` | PDF done; polish waits for Member 3's `/api/ai` and shows "coming soon" until then |
| - | Bangla + English text for all of the above | `public/lang/bn.json`, `en.json` | Done; needs a native-speaker read |
| - | Shathi demo plan (score 62, ৳8,000 + ৳2,000/month) | `public/plan/demo-plan.json` | Done |

Stubs I wrote only so the module runs alone. Each is marked `STUB` at the top. **Delete them when the owner's real file is merged:**
`api/db.py` and `api/index.py` (Member 4), `public/js/store.js` and `public/js/i18n.js` (Member 2), `public/dashboard.html` (Member 4).

Checks: `pytest -q` (19 backend tests) and `node tests/plan.test.js` (score and cost math). Browser run checked on phone and desktop sizes; the PDF prints on exactly one A4 page.

### Run it locally
```
pip install -r requirements-dev.txt
python api/index.py          # http://localhost:5000  (pages + API, in-memory DB)
pytest -q && node tests/plan.test.js
```
Set `MONGODB_URI` and `SECRET_KEY` (see `.env.example`) to use the real Atlas database.

---

## 2. Contracts your teammates must match

Send this section to the team on day 1. These are the only points where your code touches theirs.

| With | What | Detail |
|------|------|--------|
| Everyone | Protecting a route | `from auth import require_auth`, then `@require_auth`; the user id is `g.user_id` (a **string**). Store `user_id` as that string in every collection. |
| Everyone | Calling the API from the browser | `API.call(method, path, body)` from `js/api.js`. Errors have `err.status`; `0` means offline. |
| Member 4 | `index.py` | Register `auth.bp` and `plan_routes.bp`. Login sends users to `/dashboard.html`. |
| Member 4 | `db.py` | Must expose `get_db()` returning the database. |
| Member 4 | `seed.py` / guest demo | Read `public/plan/demo-plan.json` for the plan part of the demo, so there is one copy of Shathi's plan. Add a TTL index to delete guest users (and their plans) after about 30 days. |
| Member 4 | Dashboard progress | Plan step is done when the plan has `idea_score`, all 9 `canvas` boxes, and at least one `costs` item. `Plan.isDone(step)` in `plan.js` has the same rules. |
| Member 2 | Monthly fixed costs for break-even | `Plan.totals(Store.get('plan')?.costs).monthly`, or sum `costs[]` where `type == "monthly"` from `GET /api/plan`. |
| Member 2 | `store.js` | Plan module uses `Store.get`, `Store.put`, `Store.save`, `Store.onPush`, `Store.isPending`. Keep these names or tell me what changed. |
| Member 2 | `i18n.js` | Uses `I18n.load()`, `I18n.t(key, vars)`, `I18n.set(lang)`, `I18n.lang`, `data-i18n` / `data-i18n-ph`, and a `langchange` event. `t()` must return arrays as-is (chip lists). |
| Member 3 | AI polish | `POST /api/ai` body `{"task":"polish","language":"bn","fields":{"problem":"...", ...}}` returns `{"fields":{"problem":"...", ...}}`, or `{"fallback":true}` when AI is unavailable. Only the 9 box texts are sent, never name or phone. |

`plans` document shape: `user_id, idea_score, idea_answers{q1..q8: yes|unsure|no}, canvas{9 boxes}, polished{boxes}, market{customers{age, place, where[]}, competitors[{name, price, quality, good}]}, costs[{name, amount, type: one_time|monthly}], updated_at`.

---

## 3. Task breakdown

Model column: which AI model to use if you get help on that task. Haiku for small, well-defined edits; Sonnet for normal feature work; Opus only where a mistake is a security or data-loss risk. None of these tasks needs Fable 5.2.

| ID | Task | Depends on | Acceptance criteria | Model | Hours | Branch |
|----|------|-----------|---------------------|-------|-------|--------|
| T1 | Put this package into the team repo on your branch; keep stubs out of `main` once real files exist | Member 4's repo (day 1 to 2) | `python api/index.py` runs from the repo; tests pass in CI or locally | Haiku | 1 | `m1/auth` |
| T2 | Login API: register, login, guest, lockout | T1 | 19 tests pass; PIN stored only as hash; wrong phone and wrong PIN give the same message; 6th try after 5 wrong is refused | Opus (review only) | 5 | `m1/auth` |
| T3 | Landing + login page, `api.js` | T2 | Guest button reaches the dashboard in 1 tap; Bangla/English toggle works; offline guest still works with no server | Sonnet | 5 | `m1/landing` |
| T4 | Plan API: `GET`/`PUT /api/plan` | T2, Member 4 `db.py` | Bad input returns 400 with a reason; one user cannot read another's plan | Sonnet | 4 | `m1/plan-api` |
| T5 | Idea checker | T3 (fake data is fine before) | Shathi's answers give 62 and list "asked buyers outside your village" first; score saved | Sonnet | 5 | `m1/idea-checker` |
| T6 | Plan builder wizard + summary | T4 | Back works on every screen; typed text survives language switch and reload; summary shows 9 boxes, tap opens that box | Sonnet | 7 | `m1/plan-wizard` |
| T7 | Startup cost estimator | T4 | Shathi's list shows ৳8,000 / ৳2,000 / ৳10,000; delete works; Member 2 can read the monthly total | Sonnet | 4 | `m1/startup-cost` |
| T8 | 1-page PDF | T6, T7 | "Download PDF" → Save as PDF gives exactly 1 A4 page, Bangla letters joined correctly, works with Wi-Fi off | Sonnet | 4 | `m1/plan-pdf` |
| T9 | Know your market | T6 | Max 3 competitors; summary shows price range and average; missing "why different" links to builder box 4 | Sonnet | 5 | `m1/know-market` |
| T10 | AI polish hookup | T8, Member 3 `/api/ai` | With gateway: compare view, keep/reject per box, PDF uses kept text. Without it: "coming soon" note, nothing breaks | Sonnet | 3 | `m1/plan-polish` |
| T11 | Bangla text check by a native speaker; fix awkward lines | T5 to T9 | A non-technical Bangla reader understands every screen | Haiku (for the edits) | 2 | `m1/bangla-text` |
| T12 | Swap stubs for real `db.py`, `index.py`, `store.js`, `i18n.js`; retest whole flow | Members 2 and 4 merged | Stub files deleted; guest → plan → PDF works on the Vercel preview link | Opus (review) | 3 | `m1/integration` |
| T13 | Test on 2 cheap Android phones and Chrome "Slow 3G"; fix bugs | T12 | Each page usable at 360 px wide; all buttons at least 44 px; no console errors | Haiku (small fixes) | 4 | `m1/fixes` |
| T14 | Demo rehearsal + be ready to explain `auth.py` and `idea.html` | T13 | 1.5-minute run without typing (guest data) | none | 2 | none |
| | | | | | **54** | |

Most of T2 to T10 is written. Your hours now go into understanding the code, merging it in small PRs, integration (T12), Bangla review (T11) and phone testing (T13).

---

## 4. Schedule against the team gates

| Week | Your tasks | PRs to open | Gate |
|------|-----------|-------------|------|
| 1 · Setup | T1, T2, T3, T4 (with Member 4's DB from day 2) | `m1/auth`, `m1/landing`, `m1/plan-api` | **Gate 1:** live link, login works (by day 4) |
| 2 · MVP | T5, T6, T7, T8 | `m1/idea-checker`, `m1/plan-wizard`, `m1/startup-cost`, `m1/plan-pdf` | **Gate 2:** Shathi demo works end to end |
| 3 · Complete | T9, T10, T11, T12 | `m1/know-market`, `m1/plan-polish`, `m1/bangla-text`, `m1/integration` | **Gate 3:** feature freeze, Wi-Fi-off test passes |
| 4 · Submit | T13, T14; review Member 2's PRs; give Member 4 your README lines | `m1/fixes` | **Gate 4:** all 4 submissions public |

If Gate 2 slips: drop T9 and T10, never T5 to T8.

GitHub habits from the team plan: one PR per feature, Member 4 reviews, squash and merge, commit on every day you work. Commit the real work as you integrate and test it; don't fake a commit history.

---

## 5. Your 1.5-minute demo (part 1 of the team demo)

1. Open the live link on a phone. Tap **অতিথি হিসেবে দেখুন** (Try as guest).
2. Show the language button switching Bangla ↔ English.
3. Plan → Idea: score **62/100**, top tip "ask buyers outside your village".
4. Plan → Plan: the 9-box Lean Canvas filled in.
5. Plan → Costs: ৳8,000 one-time, ৳2,000 per month, ৳10,000 to start (say: "Member 2's break-even reads this ৳2,000").
6. Plan → PDF: tap **Download PDF**, show the 1-page plan.

---

## 6. Risks and decisions to know

- **PDF uses the browser's print-to-PDF, not jsPDF.** The team plan allows either. jsPDF cannot join Bangla letters (conjuncts) without extra font work; printing works offline and renders Bangla correctly. On Android Chrome: Share/Print → Save as PDF.
- **Fonts and Bootstrap load from CDNs.** Member 2's service worker must cache them, or copy them into `public/` for a guaranteed offline first load.
- **Text limit 280 characters per box** in the wizard, so the PDF stays on one page.
- **Lockout:** 5 wrong PINs lock that phone number for 15 minutes. Someone could lock out another user on purpose. Acceptable for a prototype; mention it if a judge asks.
- **Guest users pile up** in the database: Member 4's TTL index (section 2) handles it.
- **Until Member 3 merges `/api/ai`,** "Polish with AI" shows the "coming soon" note (the server answers 405). That is expected.
- **AI disclosure:** the competition requires naming AI coding assistants. Add to the README that Claude helped write the Member 1 code and this plan.
