'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, sku, name, hsn, price, qty) {
  // Persisted order lines carry HSN but no explicit GST rate.
  return { id, sku, name, hsn, price, qty, gstRate: null };
}

function compare(items, coupon) {
  const code = coupon || '';
  return {
    checkout: pricing.computeTotals(items, code),
    invoice: invoice.computeInvoiceFigures({ items, coupon: code })
  };
}

test('CURRENT BEHAVIOUR: invoice for #1001 defaults 5% and 12% HSN lines to 18%', () => {
  const items = [
    line(1, 'GRN-001', 'Rice', '1006', 1000, 1),
    line(6, 'DRY-001', 'Ghee', '0405', 500, 1)
  ];
  const result = compare(items, '');

  assert.deepEqual(result.checkout.lines.map((row) => row.gstPercent), [5, 12]);
  assert.equal(result.checkout.subtotal, 1500);
  assert.equal(result.checkout.tax, 110);
  assert.equal(result.checkout.total, 1610);

  assert.deepEqual(result.invoice.rows.map((row) => row.gstPercent), [18, 18]);
  assert.equal(result.invoice.subtotal, 1500);
  assert.equal(result.invoice.discount, 0);
  assert.equal(result.invoice.tax, 270);
  assert.equal(result.invoice.cgst, 135);
  assert.equal(result.invoice.sgst, 135);
  assert.equal(result.invoice.total, 1770);
});

test('CURRENT BEHAVIOUR: invoice for #1002 applies SAVE10 to subtotal plus invoice tax', () => {
  const items = [
    line(1, 'GRN-001', 'Rice', '1006', 640, 1),
    line(4, 'OIL-001', 'Sunflower oil', '1512', 190, 2)
  ];
  const result = compare(items, 'SAVE10');

  assert.equal(result.checkout.discount, 102);
  assert.equal(result.checkout.tax, 45.9);
  assert.equal(result.checkout.total, 963.9);

  assert.equal(result.invoice.discount, 120.36);
  assert.deepEqual(result.invoice.rows.map((row) => row.gstPercent), [18, 18]);
  assert.equal(result.invoice.tax, 183.6);
  assert.equal(result.invoice.cgst, 91.8);
  assert.equal(result.invoice.sgst, 91.8);
  assert.equal(result.invoice.total, 1083.24);
});

test('CURRENT BEHAVIOUR: invoice for #1004 ignores the SAVE10 ₹150 discount cap', () => {
  const items = [
    line(5, 'OIL-002', 'Groundnut oil', '1508', 1120, 2)
  ];
  const result = compare(items, 'SAVE10');

  assert.equal(result.checkout.discount, 150);
  assert.equal(result.checkout.tax, 104.5);
  assert.equal(result.checkout.total, 2194.5);

  assert.equal(result.invoice.discount, 264.32);
  assert.equal(result.invoice.tax, 403.2);
  assert.equal(result.invoice.cgst, 201.6);
  assert.equal(result.invoice.sgst, 201.6);
  assert.equal(result.invoice.total, 2378.88);
});

test('CURRENT BEHAVIOUR: invoice for #1008 matches checkout when all items are 18% and uncouponed', () => {
  const items = [
    line(8, 'BEV-001', 'Tea', '0902', 140, 1),
    line(12, 'BEV-003', 'Kokum syrup', '2106', 180, 2)
  ];
  const result = compare(items, '');

  assert.equal(result.checkout.subtotal, 500);
  assert.equal(result.checkout.discount, 0);
  assert.equal(result.checkout.tax, 90);
  assert.equal(result.checkout.total, 590);

  assert.equal(result.invoice.subtotal, 500);
  assert.equal(result.invoice.discount, 0);
  assert.deepEqual(result.invoice.rows.map((row) => row.gstPercent), [18, 18]);
  assert.equal(result.invoice.tax, 90);
  assert.equal(result.invoice.cgst, 45);
  assert.equal(result.invoice.sgst, 45);
  assert.equal(result.invoice.total, 590);
});
