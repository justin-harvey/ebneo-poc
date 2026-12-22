import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanPeople, linkedinSlug, peopleProblem, xHandle } from '../src/lib/people.mjs';

const group = (name, ...members) => ({ name, members });

test('X handles: handle, @handle or address', () => {
  for (const v of ['ebneo', '@ebneo', ' https://x.com/ebneo ', 'twitter.com/ebneo?s=20', 'https://www.twitter.com/@ebneo/'])
    assert.equal(xHandle(v), 'ebneo', v);
  for (const v of ['', null, 'two words', 'https://example.org/ebneo', 'javascript:alert(1)', 'a'.repeat(16)])
    assert.equal(xHandle(v), '', String(v));
});

test('LinkedIn: slug or address', () => {
  for (const v of ['jane-doe-1', 'https://www.linkedin.com/in/jane-doe-1/', 'se.linkedin.com/in/jane-doe-1?x=1'])
    assert.equal(linkedinSlug(v), 'jane-doe-1', v);
  assert.equal(linkedinSlug('https://www.linkedin.com/in/karin-b%C3%A4ck-9/'), 'karin-b%C3%A4ck-9');
  for (const v of ['', 'https://example.org/in/jane', 'linkedin.com', 'https://www.linkedin.com/company/ebneo', 'javascript:alert(1)'])
    assert.equal(linkedinSlug(v), '', v);
});

test('a LinkedIn address in the X field moves; photos and unknown fields are dropped', () => {
  const { groups } = cleanPeople({ groups: [group(' Board ', { name: ' Jane ', img: '/a.jpg', x: 'https://www.linkedin.com/in/jane/' })] });
  assert.deepEqual(groups, [group('Board', { name: 'Jane', role: '', aff: '', x: '', linkedin: 'jane' })]);
});

test('problems are reported before saving', () => {
  const p = (...groups) => peopleProblem({ groups });
  assert.equal(p(group('Board', { name: 'Jane' }), group('Contributors')), null);
  assert.match(p(group(' ', { name: 'Jane' })), /needs a name/);
  assert.match(p(group('Board', { name: 'Jane' }), group('board')), /Two groups/);
  assert.match(p(group('Board', { name: '' })), /has no name/);
  assert.match(p(group('Board', { name: 'Jane', x: 'two words' })), /X handle/);
  assert.match(p(group('Board', { name: 'Jane', linkedin: 'two words' })), /LinkedIn/);
  assert.match(p(group('Board')), /at least one person/);
  assert.match(p(), /at least one person/);
});

test('the stored list is valid and already clean', () => {
  const people = JSON.parse(readFileSync(new URL('../src/data/people.json', import.meta.url), 'utf8'));
  assert.equal(peopleProblem(people), null);
  assert.deepEqual(cleanPeople(people), people);
});
