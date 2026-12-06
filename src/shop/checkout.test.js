import { describe, expect, it } from 'vitest';
import { createOrderNumber, FREE_SHIPPING_FROM, orderTotals, shippingCost } from './checkout.js';

describe('shippingCost', () => {
  it('charges for standard shipping below the free threshold', () => {
    expect(shippingCost('standard', FREE_SHIPPING_FROM - 1)).toBe(499);
    expect(shippingCost('standard', FREE_SHIPPING_FROM)).toBe(0);
  });

  it('always charges for express shipping', () => {
    expect(shippingCost('express', 100)).toBe(1299);
    expect(shippingCost('express', 1_000_000)).toBe(1299);
  });

  it('treats unknown methods as standard', () => {
    expect(shippingCost('teleport', 100)).toBe(499);
  });
});

describe('orderTotals', () => {
  it('adds shipping to the subtotal', () => {
    expect(orderTotals(1000, 'standard')).toEqual({ subtotal: 1000, shipping: 499, total: 1499 });
    expect(orderTotals(6000, 'standard')).toEqual({ subtotal: 6000, shipping: 0, total: 6000 });
    expect(orderTotals(6000, 'express')).toEqual({ subtotal: 6000, shipping: 1299, total: 7299 });
  });

  it('charges nothing for an empty order', () => {
    expect(orderTotals(0, 'express')).toEqual({ subtotal: 0, shipping: 0, total: 0 });
  });
});

describe('createOrderNumber', () => {
  it('makes readable demo order numbers', () => {
    expect(createOrderNumber()).toMatch(/^PDV-[2-9A-HJ-NP-Z]{8}$/);
    expect(createOrderNumber(() => 0)).toBe('PDV-22222222');
    expect(createOrderNumber(() => 0.999)).toBe('PDV-ZZZZZZZZ');
  });
});
