import assert from 'node:assert/strict';
import { searchOpportunities, getOpportunityById, getStatus } from '../src/services/opportunityService.js';
const all = await searchOpportunities();
assert.equal(all.length, 10);
assert.equal((await searchOpportunities({query:'asan'})).length, 1);
assert.equal((await searchOpportunities({category:'Təcrübə'})).length, 2);
assert.equal((await searchOpportunities({category:'Könüllülük', city:'Bakı'})).length, 2);
assert.equal((await getOpportunityById('asan-gonullu')).organization, 'ASAN xidmət');
assert.equal(await getOpportunityById('yoxdur'), null);
assert.equal(getStatus({deadline:'2020-01-01',startDate:'2019-01-01'}), 'closed');
for (const path of ['/', '/imkanlar','/konulluluk','/layiheler','/tecrube','/tedbirler','/haqqimizda','/daxil-ol','/qeydiyyat','/imkan/asan-gonullu','/imkan/yoxdur']) {
  const response = await fetch(`http://127.0.0.1:5173${path}`);
  assert.equal(response.status, 200, `Route did not load: ${path}`);
}
console.log('Smoke checks passed: search, category/city filters, detail lookup, missing ID, status calculation, 11 direct routes.');
