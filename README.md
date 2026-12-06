# UddoktaLab

> A Bangla-first toolkit that helps a small entrepreneur move from an idea to a priced, marketable, trackable micro-business.

**Stage:** public static frontend prototype  
**Primary actor:** entrepreneur  
**Live actor entry point:** [UddoktaLab prototype](https://uddoktalab-public.vercel.app/)  
**Video pitch (3:00):** (https://www.youtube.com/watch?v=i_Iq6lFLXHE)

**Code repository:** (https://github.com/Eshka1/UddoktaLab)

**License:** [MIT](LICENSE)

## 1. Executive summary

UddoktaLab is designed for a Bangladeshi micro-entrepreneur who may have a product, but not a structured way to validate the idea, calculate a sustainable price, reach customers, or build consistent habits. The prototype puts those decisions into one low-bandwidth, Bangla-first workspace.

The product journey is deliberately simple:

**Plan → Price → Market → Grow**

The current submission is a frontend-only, browser-local prototype. It demonstrates the core user experience with static content, deterministic calculations, editable templates, simulated authentication, sample data, and local persistence. It does not claim to be a production financial service or a live AI product.

## 2. Actor model

There is one domain actor in the current product: the **Entrepreneur**.

That actor has two access modes:

| Access mode | Purpose | Data boundary |
| --- | --- | --- |
| Guest entrepreneur | Judge/demo path; opens the seeded Shathi sample business immediately | Browser-local demo state |
| Returning entrepreneur | Prototype simulation of login/register; lets a user revisit their local workspace | Browser-local state keyed to the entered phone value |

There is no admin, lender, buyer, mentor, or staff dashboard in the current scope. Those would be separate actors for a future production release, not hidden actors in this prototype. The single actor-level live link above is therefore intentional; module screens are reached through the in-app navigation rather than exposed as page-wise submission links.

## 3. Problem, users, and proposed solution

### Bangladesh-specific problem

Micro-entrepreneurs frequently make business decisions using scattered notes and guesswork. They need to understand whether an idea is viable, what one unit really costs, which price leaves a margin, how to communicate the offer, and what action to take next.

### Target users

- Home-based food and craft sellers
- Rural and peri-urban first-time entrepreneurs
- Small Facebook/WhatsApp sellers
- Informal businesses moving toward repeatable operations

### Solution hypothesis

If a new entrepreneur can complete a guided plan, see transparent unit economics, reuse locally appropriate marketing templates, and follow a small growth routine in Bangla, they can make better early decisions and reduce avoidable business mistakes.

### Business model direction

The prototype is free to explore. A future production model can combine:

- free core calculators and learning content;
- optional paid business-plan/report exports;
- partnerships with entrepreneurship programmes and local training providers;
- an organisation plan for incubators or community mentors.

Pricing and revenue assumptions must be validated with real users before production launch.

## 4. Feature coverage

| Module | User outcome | Current prototype coverage |
| --- | --- | --- |
| Plan | Decide whether an idea is worth testing and document the assumptions | Idea check, guided builder, market notes, startup costs, polish simulation, export/print |
| Price | Understand cost, price, margin, and volume needed to break even | Cost items, price suggestion, break-even chart, market comparison |
| Market | Turn product details into practical promotion actions | Caption/listing templates, editable output, seven-day planner, marketing guide |
| Grow | Continue learning and review basic business activity | Dashboard, ten lessons, quizzes, Ask Uddokta demo, sales log |
| Shared UX | Make the tool usable on a phone and in Bangla | Bangla/English toggle, responsive CSS, local persistence, empty/error states, print/share actions |

## 5. Primary workflow

1. Open the live actor entry point.
2. Choose **Try as guest** to start the seeded sample business.
3. Complete or inspect the Plan flow.
4. Add or edit a product in Price; change cost and selling price and observe margin/break-even updates.
5. Generate editable Market outputs and save a seven-day plan.
6. Open Grow, complete a lesson quiz, ask the demo assistant a question, and record a sample sale.
7. Refresh the browser to confirm local persistence.
8. Use the language toggle and test the same journey in English.

## 6. Architecture

### 6.1 System context

```mermaid
flowchart LR
    E[Entrepreneur] --> B[Browser]
    B --> V[Vercel static deployment]
    V --> P[HTML + CSS + JavaScript + JSON]
    P --> L[(localStorage)]
    P --> C[Service-worker cache]
    E -. no production account or server required .-> B
```

### 6.2 Frontend containers

```mermaid
flowchart TB
    Shell[Shared shell and navigation] --> Plan[Plan screens]
    Shell --> Price[Price screens]
    Shell --> Market[Market screens]
    Shell --> Grow[Grow screens]
    Plan --> I18n[i18n + shared CSS]
    Price --> I18n
    Market --> I18n
    Grow --> I18n
    Plan --> Store[Store + static API compatibility layer]
    Price --> Store
    Market --> Store
    Grow --> Store
    Store --> Local[(Browser localStorage)]
    Content[Demo business + lesson JSON] --> Plan
    Content --> Grow
```

### 6.3 Runtime interaction

```mermaid
sequenceDiagram
    actor E as Entrepreneur
    participant UI as Static UI
    participant JS as Frontend modules
    participant LS as localStorage
    E->>UI: Choose guest or simulated login
    UI->>JS: Initialise shell and module
    JS->>LS: Read local workspace
    LS-->>JS: Demo plan, products, progress, sales
    JS-->>UI: Render cards, forms, charts, and feedback
    E->>UI: Edit, calculate, save, print, or share
    UI->>JS: Validate and handle action
    JS->>LS: Persist browser-local state
    LS-->>UI: Updated local view
```

### 6.4 Data/state model

```mermaid
erDiagram
    USER ||--o{ PRODUCT : owns
    USER ||--o{ SALE : records
    USER ||--o{ LESSON_PROGRESS : completes
    USER ||--o{ CONTENT_ITEM : saves
    USER ||--|| PLAN : maintains
    PLAN {
      string language
      string idea
      json canvas
      json costs
    }
    PRODUCT {
      string id
      string name
      number price
      json cost_items
      number fixed_costs
    }
```

The diagrams describe the current browser model, not a deployed database schema.

## 7. Rulebook alignment and scoring outlook

The implementation is aligned to the supplied Aethermind 2026 Rulebook's public static-prototype stage. The rulebook requires a public repository, a public deployed mockup, a clear solution, a technical explanation, SDG mapping, and open-source code. It also defines separate submission materials (lean canvas/pitch deck and a short video).

### Round 1 rubric — current evidence and next work

| Criterion | Weight | Current evidence | Planned improvement before final submission |
| --- | ---: | --- | --- |
| Problem statement & solution fit | 30% | Bangladesh-specific problem, target user, and Plan→Price→Market→Grow flow documented here | Conduct user interviews, quantify pain points, and add evidence to the pitch deck |
| Market research & target audience | 25% | Defined initial segments and market workflow | Add competitor scan, TAM/SAM/SOM assumptions, interview findings, and validation citations |
| Business model & scalability | 20% | Revenue direction and repeatable browser workflow described | Validate willingness to pay, unit economics, acquisition channels, and scale plan |
| Technical feasibility & frontend mockup | 15% | Working static deployment, responsive screens, local state, diagrams, and QA checklist | Add production architecture, performance/accessibility measurements, and final integration evidence during the permitted build window |
| UN SDG alignment | 10% | SDG 8 / Target 8.3 and measurable proxy outcomes documented | Define baseline/target metrics and collect pilot results |

### Demo Day final rubric — readiness outlook

| Criterion | Weight | Current status | What must happen next |
| --- | ---: | --- | --- |
| Working product | 35% | Core frontend journey is demonstrable with deterministic local data | Run a complete device/browser test matrix and build production persistence during the allowed build window |
| Business model, scalability, practicality | 30% | Hypothesis and module flow are documented | Validate pricing, onboarding, retention, and operational support |
| AI integration | 15% | Intentionally absent from this preliminary frontend-only build | If the team proceeds to the final build, add meaningful AI functionality only during the rulebook's permitted window and disclose provider, prompts/data handling, and original logic |
| Real problem and SDG impact | 10% | Problem and SDG target are mapped | Measure entrepreneur outcomes with a small pilot |
| Final presentation | 10% | Workflow and architecture are documented for the pitch | Prepare the required time-boxed demo, business pitch, Q&A, and video |

This table distinguishes what exists now from what the team should build or validate later; it does not overclaim final-round readiness.

## 8. Quality assurance

### Automated/static checks completed

- JavaScript syntax check for every file in `public/js/`
- Recursive HTML asset/link resolution check
- Confirmation that backend source and Python dependency manifests are absent from the submitted frontend tree
- Route inventory across all Plan, Price, Market, and Grow screens
- Verification that local state operations are handled by the static compatibility layer

### Manual acceptance matrix

| Area | Acceptance test |
| --- | --- |
| Entry | Root page loads; guest path reaches dashboard |
| Navigation | Every module link resolves from desktop and mobile layouts |
| Plan | Form validation, save, edit, export/print |
| Price | Add/remove cost, calculate totals, margin, break-even |
| Market | Generate, edit, copy/share fallback, save, planner completion |
| Grow | Dashboard, lesson quiz, assistant fallback, sales add/delete |
| Persistence | Refresh preserves local demo data; logout clears local workspace |
| Internationalisation | Bangla/English toggle updates visible labels |
| Resilience | Missing network does not block the guest demo |
| Responsive UI | Narrow phone and desktop layouts remain usable |
| Accessibility | Labels, focusable controls, status/error messages, semantic navigation |

## 9. Local development

Requirements: Python 3 and a modern browser.

```sh
python -m http.server 8000 --directory public
```

Open <http://127.0.0.1:8000/>. Serving over HTTP is required for module scripts and service-worker behaviour.

For a release check:

```sh
# JavaScript syntax
node --check public/js/api.js
node --check public/js/app.js
node --check public/js/grow.js
node --check public/js/i18n.js
node --check public/js/market.js
node --check public/js/plan.js
node --check public/js/price.js
node --check public/js/store.js
```

## 10. Deployment

The Vercel project should point to the repository root and use `public/` as its output directory. No build command, runtime secret, database, or server process is required for this prototype. A push to the connected deployment branch creates the next static deployment.
## SDG impact

| Target | How UddoktaLab helps | What we will measure in the pilot |
| --- | --- | --- |
| **8.3 (main)**, indicator 8.3.1: informal employment, and support for micro and small enterprises | Gives first-time and informal sellers a guided path from idea to plan, pricing and marketing, in Bangla and offline, so they start and keep running a business with fewer costly mistakes | Users who finish the idea check and business plan; users whose price covers cost plus a positive margin; users who log sales for 4 or more weeks; share of users still active after 3 months |
| 4.4: skills for employment and entrepreneurship | Ten short Bangla lessons with quizzes teach profit calculation, pricing, product photos and digital selling | Lessons completed per user; quiz score on first attempt compared with retake; users who apply a lesson, such as re-pricing a product |
| 9.3, indicator 9.3.2: small-scale enterprises' access to financial services | The one-page plan PDF, startup cost estimate and sales log give sellers the records a lender or NGO asks for | Users who export a plan PDF; users who report using it in a loan or grant application; loans obtained by pilot users (self-reported) |
| 5.b: enabling technology for women's empowerment | Mobile-first, Bangla-first, guest mode and no required computer lower the barrier for home-based women sellers | Share of women users; share of women who complete a plan; women-led businesses that log sales |
| 1.4: equal access to economic resources and services | Offline calculators, lessons and templates work in low-connectivity villages, and the tools are free | Share of users in rural upazilas; sessions used offline and synced later; share of users with no prior written business plan |

> Baselines and targets will be set at the start of the pilot with a short onboarding survey.

## 11. Scope, safety, and limitations

- This is a decision-support prototype, not financial, legal, medical, or lending advice.
- Demo records live only in the current browser and can be removed by clearing site data.
- Do not enter real identity, customer, or financial information.
- The current release has no production backend, database, remote API, or AI provider integration.
- The static fallback is intentionally deterministic so judges can reproduce the same workflow.
- A future production release must add authentication, secure persistence, privacy controls, observability, and meaningful AI only within the competition's permitted build phase.
- Any future AI-generated media, external API, or third-party tool must be disclosed in this README as required by the rulebook.

## 12. Open-source and attribution

All competition code is public under the MIT License. The current runtime uses browser-standard HTML, CSS, JavaScript, JSON, localStorage, and service-worker APIs. The repository contains no hidden server dependency.


