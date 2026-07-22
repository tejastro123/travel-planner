process.env.TZ = 'UTC';

import { describe, it } from 'node:test';
import assert from 'node:assert';

function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function money(n, currency = "USD") {
  if (n === null || n === undefined || isNaN(n)) return "\u2014";
  const symbols = { USD: "$", INR: "\u20b9", EUR: "\u20ac", SGD: "S$", GBP: "\u00a3", JPY: "\u00a5" };
  return (symbols[currency] || currency + " ") + Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
}

function daysBetween(start, end) {
  const out = [];
  if (!start) return out;
  const s = new Date(start + "T00:00:00");
  const e = end ? new Date(end + "T00:00:00") : s;
  for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

describe('escapeHtml', () => {
  it('returns empty string for null', () => {
    assert.strictEqual(escapeHtml(null), "");
  });
  it('returns empty string for undefined', () => {
    assert.strictEqual(escapeHtml(undefined), "");
  });
  it('escapes ampersands', () => {
    assert.strictEqual(escapeHtml("&"), "&amp;");
  });
  it('escapes angle brackets', () => {
    assert.strictEqual(escapeHtml("<script>"), "&lt;script&gt;");
  });
  it('escapes quotes', () => {
    assert.strictEqual(escapeHtml('"\'"'), "&quot;&#039;&quot;");
  });
  it('passes through normal text', () => {
    assert.strictEqual(escapeHtml("hello world"), "hello world");
  });
  it('handles empty string', () => {
    assert.strictEqual(escapeHtml(""), "");
  });
});

describe('money', () => {
  it('formats USD by default', () => {
    const result = money(1234.56);
    assert.ok(result.startsWith("$"));
    assert.ok(result.includes("1"));
  });
  it('returns em dash for null', () => {
    assert.strictEqual(money(null), "\u2014");
  });
  it('returns em dash for undefined', () => {
    assert.strictEqual(money(undefined), "\u2014");
  });
  it('returns em dash for NaN', () => {
    assert.strictEqual(money(NaN), "\u2014");
  });
  it('formats INR with rupee symbol', () => {
    const result = money(500, "INR");
    assert.ok(result.startsWith("\u20b9"));
  });
  it('formats EUR with euro symbol', () => {
    const result = money(100, "EUR");
    assert.ok(result.startsWith("\u20ac"));
  });
  it('handles zero', () => {
    const result = money(0);
    assert.ok(result.startsWith("$"));
  });
});

describe('daysBetween', () => {
  it('returns single day for same start/end', () => {
    const result = daysBetween("2026-07-21", "2026-07-21");
    assert.deepStrictEqual(result, ["2026-07-21"]);
  });
  it('returns multiple days for a range', () => {
    const result = daysBetween("2026-07-21", "2026-07-24");
    assert.deepStrictEqual(result, ["2026-07-21", "2026-07-22", "2026-07-23", "2026-07-24"]);
  });
  it('returns empty array when start is empty', () => {
    const result = daysBetween("");
    assert.deepStrictEqual(result, []);
  });
  it('handles month boundaries', () => {
    const result = daysBetween("2026-07-31", "2026-08-02");
    assert.deepStrictEqual(result, ["2026-07-31", "2026-08-01", "2026-08-02"]);
  });
  it('handles year boundaries', () => {
    const result = daysBetween("2026-12-31", "2027-01-02");
    assert.deepStrictEqual(result, ["2026-12-31", "2027-01-01", "2027-01-02"]);
  });
});

describe('addDays', () => {
  it('adds positive days', () => {
    assert.strictEqual(addDays("2026-07-21", 5), "2026-07-26");
  });
  it('subtracts days', () => {
    assert.strictEqual(addDays("2026-07-21", -3), "2026-07-18");
  });
  it('wraps month', () => {
    assert.strictEqual(addDays("2026-07-31", 2), "2026-08-02");
  });
  it('wraps year', () => {
    assert.strictEqual(addDays("2026-12-30", 5), "2027-01-04");
  });
  it('returns same date for zero offset', () => {
    assert.strictEqual(addDays("2026-07-21", 0), "2026-07-21");
  });
});
