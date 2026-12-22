// Checks the PubMed lookup used by the vote builder. No network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findStudies, parseQuery, toStudy } from '../src/lib/pubmed.mjs';

test('links, PMIDs, DOIs and words are recognised', () => {
  for (const s of ['39986385', 'PMID: 39986385', 'https://pubmed.ncbi.nlm.nih.gov/39986385/', 'https://www.ncbi.nlm.nih.gov/pubmed/39986385'])
    assert.deepEqual(parseQuery(s), { id: '39986385' }, s);
  for (const s of ['10.1056/NEJMoa2300214', 'https://doi.org/10.1056/NEJMoa2300214', 'doi:10.1056/NEJMoa2300214.', 'https://doi.org/10.1056%2FNEJMoa2300214'])
    assert.deepEqual(parseQuery(s), { term: '"10.1056/NEJMoa2300214"[doi]' }, s);
  assert.deepEqual(parseQuery(' caffeine 100% preterm '), { term: 'caffeine 100% preterm' });
});

test('a record becomes a ballot entry', () => {
  const a = (name, authtype = 'Author') => ({ name, authtype });
  assert.deepEqual(toStudy({ uid: '1', title: 'Effect of &lt;i&gt;X&lt;/i&gt; when p &lt; 0.05.', authors: [a('Salas AA'), a('Gunawan E')], source: 'J', pubdate: '2025 May' }),
    { title: 'Effect of X when p < 0.05', authors: 'Salas AA, et al.', journal: 'J', date: '2025 May', url: 'https://pubmed.ncbi.nlm.nih.gov/1/' });
  assert.equal(toStudy({ uid: '1', title: 'T', authors: [a('Solo A'), a('Group', 'CollectiveName')] }).authors, 'Solo A');
});

test('results keep PubMed order and skip unknown records', async () => {
  globalThis.fetch = async (u) => Response.json(String(u).includes('esearch')
    ? { esearchresult: { idlist: ['3', '2', '9'] } }
    : { result: { 2: { uid: '2', title: 'Two' }, 3: { uid: '3', title: 'Three' }, 9: { uid: '9', error: 'cannot get document summary' } } });
  assert.deepEqual((await findStudies('words')).map((s) => s.title), ['Three', 'Two']);
});
