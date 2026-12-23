import test from 'node:test';
import assert from 'node:assert/strict';
import { articlesProblem, cleanArticles, reviewFinder } from '../src/lib/articles.mjs';

const study = (n, more) => ({ title: `Study ${n}`, authors: '', journal: '', date: '', url: `https://pubmed.ncbi.nlm.nih.gov/${n}/`, ...more });
const problem = (...studies) => articlesProblem({ months: [{ month: '2026-12', studies }] }, (m) => m);

test('months are sorted, merged and tidied', () => {
  const months = [
    { month: '2026-11', studies: [study(10001, { extra: 'x', title: ' Study 10001 ' })] }, { month: '2026-12', studies: [study(10002)] },
    { month: '2026-10', studies: [] }, { month: 'soon', studies: [study(10003)] }, { month: '2026-11', studies: [study(10004)] }, null,
  ];
  assert.deepEqual(cleanArticles({ months }).months,
    [{ month: '2026-12', studies: [study(10002)] }, { month: '2026-11', studies: [study(10001), study(10004)] }]);
  for (const c of [null, {}, { months: 'x' }]) assert.deepEqual(cleanArticles(c), { months: [] });
});

test('problems are reported before saving', () => {
  assert.equal(problem(study(10001), study(10002)), null);
  assert.equal(problem(), null);
  assert.match(problem(study(10001, { title: ' ' })), /no title/);
  for (const url of ['', 'https://pubmed.ncbi.nlm.nih.gov/', 'javascript:alert(1)']) assert.match(problem(study(10001, { url })), /needs a link/);
  assert.match(problem(study(10001), study(10001)), /twice/);
});

test('reviews are found by PMID or DOI, and there can be several', () => {
  const a = { slug: 'a', pmid: '24106935', doi: '10.1056/NEJMoa1300071' }, b = { slug: 'b', pmid: '24106935' }, c = { slug: 'c', pmid: '', doi: '' };
  const find = reviewFinder([a, b, c]);
  assert.deepEqual(find('https://pubmed.ncbi.nlm.nih.gov/24106935/'), [a, b]);
  assert.deepEqual(find('https://doi.org/10.1056%2Fnejmoa1300071/'), [a]);
  for (const u of ['https://pubmed.ncbi.nlm.nih.gov/2410693/', 'https://example.org/a', '', null]) assert.deepEqual(find(u), []);
});
