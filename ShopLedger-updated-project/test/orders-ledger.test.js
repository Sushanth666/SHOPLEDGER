'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function dateDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }]
  };
}

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', () => {
  const result = orders.list(dateDb(), { status: 'all' });
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: date-picker from/to filters include only dates in the calendar range', () => {
  const db = dateDb();
  const fromMarch = orders.list(db, { status: 'all', from: '2022-03-01' });
  const throughFebruary = orders.list(db, { status: 'all', to: '2022-02-01' });

  assert.deepEqual(fromMarch.map((order) => order.id), [1]);
  assert.deepEqual(throughFebruary.map((order) => order.id), [2, 3]);
});

test('FIXED BEHAVIOUR: dates.normalizeDateKey returns a validated sortable key', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-99-44'), '');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
  assert.equal(dates.getFiscalYear('15/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'cash payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.id, 501);
});

test('FIXED BEHAVIOUR: string settlement "500" is stored and added as a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'cash payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without changes', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'cash payment');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  }
});

test('FIXED BEHAVIOUR: non-numeric settlement is rejected without changing the ledger', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', 'bad amount');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 501);
});

test('REGRESSION: orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', () => {
  const result = orders.list(dateDb(), { status: 'all' });
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('REGRESSION: date-picker from/to filters include only dates in the calendar range', () => {
  const db = dateDb();
  const fromMarch = orders.list(db, { status: 'all', from: '2022-03-01' });
  const throughFebruary = orders.list(db, { status: 'all', to: '2022-02-01' });

  assert.deepEqual(fromMarch.map((order) => order.id), [1]);
  assert.deepEqual(throughFebruary.map((order) => order.id), [2, 3]);
});

test('REGRESSION: string settlement amount is normalized before updating Meera', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'cash payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('REGRESSION: zero, negative, and non-numeric settlement amounts are rejected without mutation', () => {
  for (const amount of [0, -500, 'not-a-number']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid payment');

    assert.equal(result.ok, false, `amount ${String(amount)} should be rejected`);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  }
});
