'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return {
    id: 101,
    sku: 'TEST-101',
    name: 'Test product',
    hsn: '1006',
    price: 10,
    stock,
    reserved
  };
}

function makeRouteLineItem(product, qty) {
  // Matches the item object constructed in routes/orders.js.
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts qty 1 when sellable stock is 1', () => {
  const product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeRouteLineItem(product, 1)]), {
    ok: true
  });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeRouteLineItem(product, 2)]), {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeRouteLineItem(product, 0)]), {
    ok: true
  });
});

test('CURRENT BEHAVIOUR: stock 4 with reserved 3 accepts the remaining qty 1', () => {
  const product = makeProduct(4, 3);

  assert.deepEqual(inventory.check([product], [makeRouteLineItem(product, 1)]), {
    ok: true
  });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock after reserve', () => {
  const product = makeProduct(10, 2);
  const item = makeRouteLineItem(product, 1);
  const db = {
    products: [product],
    orders: [],
    nextOrderId: 9001,
    customers: []
  };

  const order = orders.add(db, {
    customer: 'Test customer',
    paymentMode: 'cash',
    status: 'pending',
    items: [item],
    subtotal: 10,
    discount: 0,
    tax: 0.5,
    total: 10.5
  });

  const beforeOrder = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, order.items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };

  const result = orders.cancel(db, order.id, 'Characterization test');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(
    { beforeOrder, afterReserve, afterCancel },
    {
      beforeOrder: { stock: 10, reserved: 2 },
      afterReserve: { stock: 9, reserved: 2 },
      afterCancel: { stock: 10, reserved: 2 }
    }
  );
});



test('allows purchase of exactly the remaining sellable quantity', () => {
  const product = makeProduct(4, 3);

  assert.deepEqual(inventory.check([product], [makeRouteLineItem(product, 1)]), {
    ok: true
  });
});

test('cancelling an order restores stock exactly once', () => {
  const product = makeProduct(10, 2);
  const item = makeRouteLineItem(product, 1);
  const db = {
    products: [product],
    orders: [],
    nextOrderId: 9002,
    customers: []
  };

  const order = orders.add(db, {
    customer: 'Test customer',
    paymentMode: 'cash',
    status: 'pending',
    items: [item],
    subtotal: 10,
    discount: 0,
    tax: 0.5,
    total: 10.5
  });

  inventory.reserve(db.products, order.items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, {
    stock: 9,
    reserved: 2
  });

  const firstCancel = orders.cancel(db, order.id, 'Regression test');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, {
    stock: 10,
    reserved: 2
  });

  const secondCancel = orders.cancel(db, order.id, 'Regression test');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, {
    stock: 10,
    reserved: 2
  });
});

