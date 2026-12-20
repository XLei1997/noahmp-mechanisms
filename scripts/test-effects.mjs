// Run from the project root with Node 24: node --test scripts/test-effects.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { contrast, summarize } from '../src/effect-math.ts';

function near(actual, expected) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-12,
    `expected ${expected}, got ${actual}`);
}

test('additive responses have no interaction', () => {
  const matrix = [[10, 13], [14, 17]];
  const s = summarize(matrix);
  near(s.mean, 13.5);
  near(s.scheme, 16 / 25);
  near(s.parameter, 9 / 25);
  near(s.interaction, 0);
  assert.equal(s.schemeRange, 4);
  assert.equal(s.parameterRange, 3);
  assert.equal(s.residualMax, 0);
  assert.equal(contrast(matrix, 1, 1).interaction, 0);
});

test('crossing responses can vary entirely through interaction', () => {
  const matrix = [[0, 8], [8, 0]];
  assert.deepEqual(summarize(matrix), {
    mean: 4, scheme: 0, parameter: 0, interaction: 1,
    schemeRange: 0, parameterRange: 0, residualMax: 4, constant: false,
  });
  assert.deepEqual(contrast(matrix, 1, 1), {
    reference: 0, parameter: 8, scheme: 8, interaction: -16, total: 0, value: 0,
  });
});

test('a rectangular grid recovers the independently computed sums of squares', () => {
  const matrix = [[1, 4, 7], [3, 5, 7]];
  const s = summarize(matrix);
  near(s.mean, 4.5);
  near(s.scheme, 1.5 / 27.5);
  near(s.parameter, 25 / 27.5);
  near(s.interaction, 1 / 27.5);
  near(s.scheme + s.parameter + s.interaction, 1);
  near(s.schemeRange, 1);
  near(s.parameterRange, 5);
  near(s.residualMax, 0.5);
  const t = summarize(matrix[0].map((_, j) => matrix.map(row => row[j])));
  near(t.parameter, s.scheme);
  near(t.scheme, s.parameter);
  near(t.interaction, s.interaction);
});

test('all signed terms reconstruct every value and leave the input intact', () => {
  const matrix = Object.freeze([[3.5, 1.1, 5], [4, 9, 10], [1, 0, 7]].map(Object.freeze));
  summarize(matrix);
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix[i].length; j++) {
      const c = contrast(matrix, i, j);
      assert.equal(c.reference, 3.5);
      near(c.parameter, matrix[0][j] - matrix[0][0]);
      near(c.scheme, matrix[i][0] - matrix[0][0]);
      near(c.total, c.scheme + c.parameter + c.interaction);
      near(c.reference + c.total, matrix[i][j]);
      assert.equal(c.value, matrix[i][j]);
      if (!i || !j) near(c.interaction, 0);
    }
  }
});

test('constant and one-dimensional grids retain measured values without percentages', () => {
  for (const matrix of [[[0]], [[7, 7], [7, 7]], [[1, 2, 3]], [[1], [2], [3]]]) {
    const s = summarize(matrix);
    for (const key of ['scheme', 'parameter', 'interaction']) assert.equal(s[key], null);
    assert.equal(s.residualMax, 0);
    assert.equal(s.constant, new Set(matrix.flat()).size === 1);
  }
  assert.equal(summarize([[1, 2, 3]]).parameterRange, 2);
  assert.equal(summarize([[1], [2], [3]]).schemeRange, 2);
  assert.equal(contrast([[0]], 0, 0).value, 0);
});

test('shared offsets and unit conversions preserve the fractions', () => {
  for (const [offset, scale] of [[1e14, 1], [0, 1e-220], [0, 1e220]]) {
    const s = summarize([[1, 4, 7], [3, 5, 7]].map(row => row.map(v => offset + scale * v)));
    near(s.scheme, 1.5 / 27.5);
    near(s.parameter, 25 / 27.5);
    near(s.interaction, 1 / 27.5);
  }
});

test('incomplete grids, unconfirmed responses and bad indices are rejected', () => {
  for (const invalid of [[], [[]], [[1], [2, 3]], [[0, null]], [[NaN]], [[Infinity]], [[1, , 3]]]) {
    assert.throws(() => summarize(invalid), RangeError);
    assert.throws(() => contrast(invalid, 0, 0), RangeError);
  }
  for (const [i, j] of [[-1, 0], [0, -1], [1, 0], [0, 1], [0, 0.5], [NaN, 0]]) {
    assert.throws(() => contrast([[1]], i, j), RangeError);
  }
});
