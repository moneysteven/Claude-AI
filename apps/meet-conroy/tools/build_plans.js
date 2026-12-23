// Copies the parts of content/plans.json the app uses into js/plans.js (the DATA block), so Conroy's plan facts and the
// Storefront rule come from the one plans file (docs/ROUND-4-PLAN.md R4.2; the owner's answers of 23 December 2026).
//   node tools/build_plans.js          (run after editing content/plans.json; tools/qa-plans.js checks they match)
//   node tools/build_plans.js --check  (exit 1 if js/plans.js is out of date)
// The block is one JSON string, so tools/extract_strings.js never takes the English labels in it for screen words: the
// app shows plan names as written (proper nouns) and says everything else through t().
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content/plans.json'), JS = path.join(ROOT, 'js/plans.js');

const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
function data() {
  const P = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  return {
    version: P.version, updated: P.updated, currency: P.currency,
    storefront: pick(P.fixed.storefront, ['sellerFeePercent', 'whopProcessingFee', 'minimumProductPriceUSD']),
    individual: pick(P.individual || {}, ['yearlyOffPerMonthUSD', 'undecided']),
    features: P.features.map(f => pick(f, ['id', 'label', 'words', 'status', 'route', 'everyPlan', 'realApp', 'previewNote'])),
    plans: P.plans.map(p => pick(p, ['id', 'rank', 'name', 'family', 'price', 'priceOptions', 'yearly', 'x', 'blurb', 'includes', 'allowances',
      'afterCloud', 'extra', 'clientCompanies', 'perPerson', 'minPeople', 'maxSelfServe', 'smallestBill', 'storefront', 'biggest',
      'seats', 'storageGBPerSeat', 'storageAddOns', 'signIn'])),                 // Judy Team's seats (build plan 5.2)
  };
}
function render() {
  const js = fs.readFileSync(JS, 'utf8');
  const body = `/* @generated:plans (tools/build_plans.js from content/plans.json) */\nconst DATA = JSON.parse(${JSON.stringify(JSON.stringify(data()))});\n/* @end:plans */`;
  if (!/\/\* @generated:plans[\s\S]*?\/\* @end:plans \*\//.test(js)) throw new Error('js/plans.js has no @generated:plans block');
  return js.replace(/\/\* @generated:plans[\s\S]*?\/\* @end:plans \*\//, () => body);
}
if (require.main === module) {
  const next = render(), cur = fs.readFileSync(JS, 'utf8');
  if (process.argv.includes('--check')) { if (next !== cur) { console.log('js/plans.js is out of date: run node tools/build_plans.js'); process.exit(1); } console.log('plans: in sync'); }
  else { fs.writeFileSync(JS, next); const d = data(); console.log(`js/plans.js: ${d.plans.length} plans and ${d.features.length} features from content/plans.json`); }
}
module.exports = { data, render };
