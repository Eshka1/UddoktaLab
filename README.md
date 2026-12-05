# UddoktaLab

UddoktaLab is a Bangla-first, mobile-friendly frontend prototype for small and rural entrepreneurs in Bangladesh. It guides an entrepreneur from idea validation to pricing, marketing, and early growth using an interactive static demo.

## Public prototype

| Actor | Live experience |
| --- | --- |
| Entrepreneur / guest user | [Open UddoktaLab](https://uddoktalab-public.vercel.app/) |
|Video pitch (3:01) | https://www.youtube.com/watch?v=i_Iq6lFLXHE |
|Code repository | https://github.com/Eshka1/UddoktaLab |

The prototype is intentionally guest-friendly. No account, password, API key, server, or database is required to explore the demo. The live link above is the actor-level entry point; product modules are reached from the in-app navigation.

## Why this matters

Bangladeshi micro-entrepreneurs often make decisions with scattered notes, uncertain costs, and limited marketing support. UddoktaLab brings the first practical steps into one low-bandwidth, Bangla-first workspace: validate an idea, understand the market, calculate a viable price, publish a simple promotion, and follow a growth routine.

The product aligns with **UN SDG 8 (Decent Work and Economic Growth), especially Target 8.3**: supporting productive entrepreneurship and the growth of micro, small, and medium enterprises. The demo makes this impact measurable through completed plans, viable unit economics, marketing actions, lesson progress, and recorded sample sales.

## Product scope

| Module | What the entrepreneur can demonstrate |
| --- | --- |
| Plan | Idea readiness check, lean business-plan builder, market notes, startup-cost estimate, plan polish simulation, and printable/exportable plan |
| Price | Unit-cost calculator, suggested selling price, margin view, break-even analysis, and market-price comparison |
| Market | Social caption template, product-listing template, seven-day content planner, and practical marketing guide |
| Grow | Growth dashboard, ten short lessons with quizzes, Ask Uddokta demo assistant, and a simple sales log |

The interface supports Bangla-first copy with an English toggle, responsive layouts, accessible form controls, sample data, empty states, feedback banners, charts, modal dialogs, printable views, and a service-worker-backed offline shell where the browser permits it.

## Actor workflow

1. Open the public prototype as the Entrepreneur / guest actor.
2. Choose the guest/demo entry point and review the seeded sample business.
3. Move through Plan to capture an idea and basic market assumptions.
4. Use Price to test unit cost, selling price, margin, and break-even quantity.
5. Use Market to prepare a caption, listing, and seven-day promotion routine.
6. Use Grow to review the dashboard, complete lessons, ask a sample question, and record a sample sale.
7. Refresh or revisit modules to verify that browser-local progress persists.

## Architecture

```mermaid
flowchart LR
    U[Entrepreneur / guest browser] --> H[Static HTML pages]
    H --> C[CSS design system]
    H --> J[Frontend JavaScript modules]
    J --> S[localStorage demo state]
    J --> D[Static demo data and lesson JSON]
    J --> W[Service worker cache]
    V[Vercel static hosting] --> H
```

```mermaid
flowchart TB
    Shell[Shared shell: navigation, language, feedback, print] --> Plan[Plan module]
    Shell --> Price[Price module]
    Shell --> Market[Market module]
    Shell --> Grow[Grow module]
    Plan --> Store[Browser store]
    Price --> Store
    Market --> Store
    Grow --> Store
    Store --> Local[(localStorage)]
```

There is no runtime backend in this submission. `public/js/api.js` is a browser-local compatibility layer used by the existing UI; it does not call a remote API. Calculations, templates, progress, and demo records remain on the device. This keeps the Round 1 prototype within the rulebook's static frontend/mockup scope.

## Repository layout

```text
public/
  index.html, dashboard.html       entry points
  plan/ price/ market/ grow/        module screens
  css/style.css                    shared responsive design system
  js/                              local state, navigation, calculators, i18n
  data/ lessons/                   static sample content
  sw.js                            offline shell cache
vercel.json                        static deployment configuration
LICENSE                            MIT open-source license
```

## Run locally

Requirements: Python 3 and a modern browser. From the repository root:

```sh
python -m http.server 8000 --directory public
```

Open <http://127.0.0.1:8000/>. Serving through HTTP (instead of opening files directly) enables module scripts and the service worker.

## Verification checklist

- Load the root entry point and guest/demo flow.
- Visit each module from the shared navigation.
- Switch Bangla/English and verify labels remain readable.
- Add and remove a cost item; change price and confirm margin/break-even updates.
- Generate the static plan, caption, listing, and seven-day planner outputs.
- Complete a lesson quiz and add a sample sale; refresh to confirm local persistence.
- Resize to a narrow mobile viewport and a desktop viewport.
- Test a clean browser session and an offline reload after the first successful load.
- Confirm that no request is made to a backend, database, AI provider, or third-party API.

The repository is also checked with JavaScript syntax validation and static route/asset checks before release. Browser-local state is demo data, not a production data store.

## Deployment

The Vercel project should use the repository root and serve `public/` as its output directory. `vercel.json` contains the static output and service-worker cache headers. A normal push to the connected deployment branch triggers a new static deployment; no build command or environment secret is required.

## Rulebook and submission boundaries

This repository is prepared for the preliminary static-frontend requirement: public source, public deployed prototype, clear product workflow, technical architecture, SDG mapping, and an open-source license. The rulebook separately requires a lean canvas/pitch deck and a short video submission; those are competition submission materials, not runtime application code.

The rulebook's later build round permits backend, database, and AI work only inside its stated build window. This repository intentionally does **not** include those integrations in the current frontend prototype. Any future production implementation must be added during the permitted window, recorded transparently in Git history, and documented here with its providers, APIs, and data handling.

## Responsible-use notes

- Demo records are stored only in the current browser and can be cleared by removing site data.
- Do not enter real financial, identity, or customer information into the prototype.
- Templates and calculations are decision-support examples, not financial, legal, or business guarantees.
- AI-generated media or third-party tools, if introduced in a future competition phase, must be disclosed in this README as required by the rulebook.

## License and attribution

The project is released under the [MIT License](LICENSE). The implementation uses browser-standard HTML, CSS, JavaScript, localStorage, and service-worker APIs; no external runtime service is required.

