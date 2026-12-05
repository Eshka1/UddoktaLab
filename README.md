# UddoktaLab
UddoktaLab is a Bangla-first toolkit for young rural entrepreneurs in Bangladesh. It helps a seller write a business plan, price a product, find customers, and keep track of what to do next.

[Open the prototype](https://uddoktalab.vercel.app/) and choose **Try as guest** to start with Shathi's mango pickle business. The sample has a ৳110 unit cost, a ৳170 selling price, and a break-even target of 34 jars per month. The public prototype runs the guest demo on the device. Hosted sign-in, cross-device sync and the AI service require credentials.

## Features and team responsibilities

| Module | Features | Shared ownership |
| --- | --- | --- |
| Plan · Member 1 | Idea readiness, Lean Canvas wizard, guided market research, startup costs, AI polish, one-page PDF, dictation and PDF sharing on compatible browsers | Phone and PIN login, guest session |
| Price · Member 2 | Unit costs, pricing and margins, break-even chart, market price comparison, printable QR labels | Offline storage, sync, Bangla and English |
| Market · Member 3 | Caption writer, listing writer, seven-day planner, marketing guide | Shared AI gateway, prompts and fallback templates |
| Grow · Member 4 | Dashboard and tips, 10 lessons with quizzes, Ask Uddokta, sales log, dark mode | Database, Vercel, guest seed and README |

After the app has loaded, a service worker keeps pages, fonts, charts, lessons and templates available offline. Changes save on the device first. The Flask API replays queued changes on reconnect using stable record IDs. When two devices edit the same record, the last accepted edit is saved.

## Run locally (static prototype)

Requires a browser and Node.js for the JavaScript checks.

```sh
python -m http.server 8000 --directory public
```

Open <http://127.0.0.1:8000>. All interactions use static sample data and browser localStorage.

```sh
python -m pytest -q
node tests/plan.test.js
node tests/toolkit.test.js
```

For browser checks, install `playwright` and `pypdf`, and run `python tests/browser_smoke.py`. The script uses installed Edge by default and supports `PLAYWRIGHT_CHANNEL=chrome`. Pass an output directory to save screenshots and the sample plan PDF. It covers two Android emulations, a throttled connection, offline replay and Bangla guest mode on a static subdirectory.

## Stack and deployment

HTML, CSS, JavaScript, localStorage and Vercel static hosting. Vercel serves only `public/`; there is no backend, API, database or AI integration.

For fallback hosting, serve just `public/` over HTTPS. Guest mode, calculators, PDF export, lessons and marketing templates run in the browser.

## AI disclosure

The server-side gateway calls the Google Gemini Developer API. The default model is `gemini-3.1-flash-lite`. Four features use it: plan polish, captions, product listings and Ask Uddokta. Prompts use selected plan text, product details and prices, or a short business summary plus the typed question. The gateway keeps the API key server-side, excludes account identifiers, removes detected phone numbers and emails and the logged-in account name from free text, and limits each account to 20 provider calls per day. Caption and listing templates work when AI is unavailable.

Under its unpaid-service terms, Google may use submitted prompts and responses to improve its products. Keep private or sensitive information out of free-text fields sent to AI. Review the provider's data-use and age terms before enabling a hosted key. [Gemini API terms](https://ai.google.dev/gemini-api/terms) · [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)

Claude assisted with the original Member 1 code and work plan. OpenAI Codex assisted with implementation, verification and submission materials. The app uses the [MIT License](LICENSE). Third-party licenses are under [public/vendor](public/vendor).
