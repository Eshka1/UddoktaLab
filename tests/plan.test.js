// node tests/plan.test.js  - checks the Plan module's pure math (idea score, cost totals)
const assert = require('assert');
const Plan = require('../public/js/plan.js');
const demo = require('../public/plan/demo-plan.json');

// Shathi's demo answers give 62 and the weakest point "never asked buyers outside the village" (q6)
const r = Plan.score(demo.idea_answers);
assert.strictEqual(r.score, demo.idea_score);
assert.deepStrictEqual(r.weakest, ['q6', 'q3', 'q5']);
assert.strictEqual(Plan.score({}).score, 0);
const allYes = Object.fromEntries(Plan.QUESTIONS.map(q => [q.id, 'yes']));
assert.deepStrictEqual(Plan.score(allYes), { score: 100, weakest: [] });
assert.strictEqual(Plan.QUESTIONS.reduce((s, q) => s + q.w, 0), 100);

// Startup costs: ৳8,000 one-time, ৳2,000 monthly (the number Member 2's break-even reads)
assert.deepStrictEqual(Plan.totals(demo.costs), { oneTime: 8000, monthly: 2000, start: 10000 });
assert.deepStrictEqual(Plan.totals(), { oneTime: 0, monthly: 0, start: 0 });
console.log('plan.test.js: all checks passed');
