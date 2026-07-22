process.env.TZ = 'UTC';

import { describe, it } from 'node:test';
import assert from 'node:assert';

function jsonCopy(obj) {
  return obj ? JSON.parse(JSON.stringify(obj)) : null;
}

describe('jsonCopy', () => {
  it('deep clones a plain object', () => {
    const original = { a: 1, b: { c: 2 } };
    const clone = jsonCopy(original);
    assert.deepStrictEqual(clone, original);
    assert.notStrictEqual(clone, original);
    clone.b.c = 99;
    assert.strictEqual(original.b.c, 2);
  });

  it('deep clones an array', () => {
    const original = [{ x: 1 }, { x: 2 }];
    const clone = jsonCopy(original);
    assert.deepStrictEqual(clone, original);
    clone[0].x = 99;
    assert.strictEqual(original[0].x, 1);
  });

  it('returns null for null input', () => {
    assert.strictEqual(jsonCopy(null), null);
  });

  it('returns null for undefined input', () => {
    assert.strictEqual(jsonCopy(undefined), null);
  });

  it('handles empty object', () => {
    assert.deepStrictEqual(jsonCopy({}), {});
  });

  it('handles primitive values', () => {
    assert.strictEqual(jsonCopy(42), 42);
    assert.strictEqual(jsonCopy("hello"), "hello");
    assert.strictEqual(jsonCopy(true), true);
  });

  it('preserves nested arrays', () => {
    const original = { items: [{ id: 1, tags: ["a", "b"] }] };
    const clone = jsonCopy(original);
    assert.deepStrictEqual(clone, original);
    clone.items[0].tags.push("c");
    assert.strictEqual(original.items[0].tags.length, 2);
  });
});
