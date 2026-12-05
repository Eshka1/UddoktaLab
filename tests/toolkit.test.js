const assert = require('node:assert/strict');
const Price = require('../public/js/price.js');
const Market = require('../public/js/market.js');
const Grow = require('../public/js/grow.js');
const templates = require('../public/data/marketing-templates.json');
const demo = require('../public/data/demo-business.json');
const plan = require('../public/plan/demo-plan.json');

assert.equal(Price.cost(demo.product), 110);
assert.equal(Price.cost({ cost_items: [{ kind: 'labour', hours: 1.5, rate: 80 }] }), 120);
assert.equal(Price.roundedPrice(Price.suggested(110, 35)), 170);
assert.equal(Price.fixedCosts(demo.product, plan), 2000);
assert.deepEqual(Price.breakEven(2000, 110, 170), { month: 34, week: 8, day: 2, contribution: 60 });
assert.equal(Price.breakEven(2000, 110, 110), null);
assert.equal(Price.breakEven(0, 110, 170).month, 0);
assert.equal(Price.compare(170, [150, 180, 200]).position, 'fair');
assert.equal(Price.compare(170, [150]), null);
assert.equal(Price.compare(120, [150, 180, 200]).position, 'cheap');
assert.equal(Price.compare(210, [100, 150]).position, 'premium');

const request = { language: 'bn', goal: 'eid', product: 'আমের আচার', price: 170, points: [] };
const captions = Market.fallback(templates, 'caption', request);
assert.equal(captions.length, 3);
assert(captions.every(item => item.includes('আমের আচার')));
assert(captions[0].includes('ঈদ'));
assert(captions.every(item => !item.includes('বৈশাখ')));
assert(Market.fallback(templates, 'listing', { ...request, language: 'en' })[0].split(/\s+/).length >= 60);
assert.equal(Market.MIX.length, 7);
assert.equal(Market.guide({ channel: 'both', budget: 'free', buyers: 'families', product: 'food' }, key => key).length, 5);

const sale = { date: '2026-11-30', qty: 5, unit_price: 170, unit_cost: 110, product_id: 'pickle', name: 'Pickle' };
const summary = Grow.weeklySales([sale, { ...sale, date: '2026-11-29' }], '2026-11-30', '2026-12-05');
assert.equal(summary.income, 850);
assert.equal(summary.profit, 300);
assert.equal(summary.best.name, 'Pickle');
console.log('toolkit.test.js: all checks passed');
