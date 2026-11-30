// Run: node src/app/article/reference-range.check.mts   (Node ≥ 22.18, no build step)
import assert from 'node:assert/strict';
import { expandReferenceRange as r, guessFamily } from './reference-range.ts';

const refs = (a: string, b: string) => r(a, b).references;

const ul = refs('ul1', 'ul10');
assert.equal(ul.length, 10);
assert.equal(ul[0], 'ul1');
assert.equal(ul[9], 'ul10');
assert.deepEqual(refs('ul1', '3'), ['ul1', 'ul2', 'ul3'], 'end may be only the number');
assert.deepEqual(refs('UL1', 'ul3'), ['UL1', 'UL2', 'UL3'], 'keeps the start spelling');
assert.deepEqual(refs('UL 50', 'UL 52'), ['UL 50', 'UL 51', 'UL 52']);
assert.deepEqual(refs('K01', 'K03'), ['K01', 'K02', 'K03'], 'zero padding');
assert.deepEqual(refs('ul5', ''), ['ul5'], 'single article');
assert.deepEqual(refs('Clé Yale', ''), ['Clé Yale'], 'single without number');
assert.deepEqual(refs('', 'ul3'), []);
assert.ok(r('ul5', 'ul2').error, 'reversed range rejected');
assert.ok(r('A1', 'B3').error, 'different prefixes rejected');
assert.ok(r('ul1', 'ul999').error, 'oversized range rejected');
assert.ok(r('Yale', 'Yale3').error, 'start without number rejected');
assert.deepEqual(refs('UL50, UL55, UL7', ''), ['UL50', 'UL55', 'UL7'], 'free list');
assert.deepEqual(refs('UL50; ul55\nUL7', ''), ['UL50', 'ul55', 'UL7'], 'list separators');
assert.deepEqual(refs('ul1-ul3, UL50', ''), ['ul1', 'ul2', 'ul3', 'UL50'], 'range inside a list');
assert.deepEqual(refs('ul1-3', ''), ['ul1', 'ul2', 'ul3'], 'dash range in one field');
assert.deepEqual(refs('UL50, ul50', ''), ['UL50'], 'dedupe');
assert.ok(r('UL50, UL55', 'UL60').error, 'list + end rejected');
assert.deepEqual(refs('UL50 UL55 UL7', ''), ['UL50', 'UL55', 'UL7'], 'space-separated list');
assert.deepEqual(refs('UL 50', 'UL 52'), ['UL 50', 'UL 51', 'UL 52'], 'spaced reference still a range start');
assert.deepEqual(refs('Clé-Yale', ''), ['Clé-Yale'], 'dash without numbers is plain');
assert.equal(guessFamily('VAC12'), 'VAC');
assert.equal(guessFamily('UL 50'), 'UL');
assert.equal(guessFamily('206'), '');
console.log('reference-range: all checks passed');
