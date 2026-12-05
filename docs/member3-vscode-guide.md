# Member 3: Market module and AI gateway

The existing monochrome styles are reused. The Market module includes a four-question marketing guide, editable caption and listing suggestions, a seven-day planner, copy/share, local saving and authenticated content sync. The guide and planner are rule-based; captions and listings work without AI using local templates. Saved Market data is available under `market_content` in the existing Store and through `GET /api/content` for the future dashboard.

## Run in VS Code

1. Open the repository folder in VS Code. Install the Python extension if prompted. Open **Terminal → New Terminal**.
2. Create and activate a virtual environment:
   - Windows PowerShell: `py -m venv .venv` then `.\.venv\Scripts\Activate.ps1`.
   - macOS/Linux: `python3 -m venv .venv` then `source .venv/bin/activate`.
   - In VS Code, select the `.venv` interpreter using **Python: Select Interpreter** if needed.
3. Install dependencies: `python -m pip install -r requirements-dev.txt`. The development requirements include `mongomock`, which is needed for local runs without MongoDB.
4. Run `python api/index.py`. Open `http://localhost:5001` on your own computer. Choose **Try as guest**, then **Market**; use the tabs to open Guide, Captions, Listing and Planner. The database is temporary unless `MONGODB_URI` is configured, so server data is lost on restart. Local browser data remains on that browser until logout or storage is cleared.
5. Enter or select a product and price. Generate a caption, edit and save it, then choose it on a day in the planner and save the week. The writers say whether AI or templates were used. Sharing uses the phone's native share sheet when available; otherwise it attempts to copy. Copy may require a secure context (HTTPS or localhost).
6. To test offline, first visit the site online and allow the service worker to install. Reload once, then use browser DevTools → Network → Offline. Open the Market pages, generate captions, and save a week. Return online **while a Market page is open** to sync, or reopen a Market page after reconnecting. Offline-only guest sessions have no server account and cannot sync; do not log out if you need their local work. Logging out clears local user data, including pending work.
7. Run tests in the terminal: `python -m pytest -q` and, if Node.js is installed, `node --test tests/plan.test.js`.

## Optional AI setup

Templates require no key. For live Gemini suggestions, set `GEMINI_API_KEY` as an environment variable before starting Flask. Optionally set `GEMINI_MODEL` (defaults to `gemini-2.5-flash`). Never commit a key or put it in frontend JavaScript. `.env.example` documents the variables, but the app does not load `.env` automatically. For example, in the activated VS Code terminal:

- PowerShell: `$env:GEMINI_API_KEY = 'your-key'` then `python api/index.py`.
- macOS/Linux: `export GEMINI_API_KEY='your-key'` then `python api/index.py`.

For deployment, set the key, `SECRET_KEY`, `MONGODB_URI`, and `MONGODB_DB` in the hosting provider's environment settings. A live provider call needs network access and a working key/model; if unavailable or the 20 calls per user per UTC day limit is reached, the gateway returns a template. Plan polish reports unavailable rather than treating the unchanged fallback as an AI rewrite. The gateway also accepts `assistant` requests for Member 4's future integration.

**Privacy:** the server sends only allowlisted task fields, not account names, PINs or phone fields. It removes recognizable Bangladesh phone numbers and email addresses from submitted text, but automatic redaction cannot detect every personal detail or name. Do not enter personal information in product details, plan boxes or assistant questions. Text sent to Gemini is subject to the provider's current terms; review them before using real data. Generated copy can be inaccurate: review it before posting.

**Sync limitation:** Market sync retries when a Market page is open and connectivity returns. It is intended for one active device at a time; simultaneous edits on multiple devices can overwrite the same saved item. Guest sessions created fully offline cannot later become server sessions automatically.

## Git workflow: use Eshika before main

The current Arena work is on `arena/277766ce-uddoktalab`, based on `Eshika`. This session can only push its current branch, not directly to `Eshika` or `main`. To move it into `Eshika`, use a pull request with **base `Eshika`** and **compare `arena/277766ce-uddoktalab`**; after review, merge that PR into `Eshika`. A separate reviewed PR can later merge `Eshika` into `main`. Do not select `main` as the base for the first PR.

In VS Code:
1. Open Source Control and review the changed files. Do not stage `.env` or secrets.
2. Stage the intended changes, write a commit message such as `Add Market tools and AI gateway`, and commit on the current branch.
3. Publish/push **only** `arena/277766ce-uddoktalab` to origin. Do not use a force push.
4. On GitHub, open a pull request and verify **base: Eshika**, **compare: arena/277766ce-uddoktalab**. Ask a teammate to review and merge it into `Eshika`.
5. When the team is ready, create a second PR with **base: main**, **compare: Eshika**, and merge only after review. No direct push to `main` is needed.
