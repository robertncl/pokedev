import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addToCart,
  CART_KEY,
  clearCart,
  MAX_PER_LINE,
  quantityLimit,
  removeFromCart,
  setQuantity,
  summarizeCart,
  useCart,
} from './cart.js';
import { getCatalog, getProduct } from './catalog.js';

const CATALOG = getCatalog();

// Products with known stock, picked from the generated catalog.
const plenty = CATALOG.find((p) => p.stock > MAX_PER_LINE);
const other = CATALOG.find((p) => p.stock > MAX_PER_LINE && p !== plenty);
const low = CATALOG.find((p) => p.stock > 1 && p.stock < MAX_PER_LINE);
const soldOut = CATALOG.find((p) => p.stock === 0);

const stored = () => JSON.parse(localStorage.getItem(CART_KEY));

beforeEach(() => {
  localStorage.clear();
});

describe('useCart', () => {
  it('starts empty', () => {
    const { result } = renderHook(() => useCart());
    expect(result.current.size).toBe(0);
  });

  it('adds items and persists them in the order added', () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart(plenty.sku));
    act(() => addToCart(other.sku, 2));
    act(() => addToCart(plenty.sku));
    expect([...result.current]).toEqual([
      [plenty.sku, 2],
      [other.sku, 2],
    ]);
    expect(stored()).toEqual([
      [plenty.sku, 2],
      [other.sku, 2],
    ]);
  });

  it('caps a line at the per-order limit and at what is in stock', () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart(plenty.sku, 99));
    act(() => addToCart(low.sku, 99));
    expect(result.current.get(plenty.sku)).toBe(MAX_PER_LINE);
    expect(result.current.get(low.sku)).toBe(low.stock);
  });

  it('ignores sold-out and unknown products', () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart(soldOut.sku));
    act(() => addToCart('PDV-NOPE'));
    expect(result.current.size).toBe(0);
    expect(localStorage.getItem(CART_KEY)).toBeNull();
  });

  it('sets, removes and clears lines', () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart(plenty.sku));
    act(() => addToCart(other.sku));
    act(() => setQuantity(plenty.sku, 4));
    expect(result.current.get(plenty.sku)).toBe(4);
    act(() => setQuantity(plenty.sku, 0));
    expect(result.current.has(plenty.sku)).toBe(false);
    act(() => removeFromCart(other.sku));
    expect(result.current.size).toBe(0);
    act(() => addToCart(plenty.sku));
    act(() => clearCart());
    expect(result.current.size).toBe(0);
    expect(stored()).toEqual([]);
  });

  it('treats invalid quantities as zero', () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart(plenty.sku, 3));
    act(() => setQuantity(plenty.sku, Number.NaN));
    expect(result.current.size).toBe(0);
    act(() => setQuantity(plenty.sku, -2));
    expect(result.current.size).toBe(0);
  });

  it('keeps the same snapshot when nothing changes', () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart(plenty.sku, 2));
    const before = result.current;
    act(() => setQuantity(plenty.sku, 2));
    act(() => removeFromCart(other.sku));
    expect(result.current).toBe(before);
  });

  it('restores a saved cart, dropping what the catalog no longer allows', () => {
    localStorage.setItem(
      CART_KEY,
      JSON.stringify([
        [plenty.sku, 3],
        ['PDV-NOPE', 1],
        [soldOut.sku, 1],
        [other.sku, 0],
        [other.sku, 1.5],
        'junk',
        [low.sku, 99],
        [plenty.sku, 2],
      ])
    );
    const { result } = renderHook(() => useCart());
    expect([...result.current]).toEqual([
      [plenty.sku, 5],
      [low.sku, low.stock],
    ]);
  });

  it('starts empty when the saved cart is not valid JSON or not a list', () => {
    localStorage.setItem(CART_KEY, 'not json');
    expect(renderHook(() => useCart()).result.current.size).toBe(0);
    localStorage.setItem(CART_KEY, '{"a":1}');
    expect(renderHook(() => useCart()).result.current.size).toBe(0);
  });

  it('shares one cart between components', () => {
    const a = renderHook(() => useCart());
    const b = renderHook(() => useCart());
    act(() => addToCart(plenty.sku));
    expect(a.result.current).toBe(b.result.current);
    expect(b.result.current.get(plenty.sku)).toBe(1);
  });

  it('picks up changes made in another tab', () => {
    const { result } = renderHook(() => useCart());
    act(() => {
      localStorage.setItem(CART_KEY, JSON.stringify([[other.sku, 2]]));
      window.dispatchEvent(new StorageEvent('storage', { key: CART_KEY }));
    });
    expect([...result.current]).toEqual([[other.sku, 2]]);
  });

  it('still works when storage is unavailable', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    const { result } = renderHook(() => useCart());
    expect(() => act(() => addToCart(plenty.sku))).not.toThrow();
    expect(result.current.get(plenty.sku)).toBe(1);
    spy.mockRestore();
  });
});

describe('quantityLimit', () => {
  it('is the stock, up to the per-order limit', () => {
    expect(quantityLimit(plenty)).toBe(MAX_PER_LINE);
    expect(quantityLimit(low)).toBe(low.stock);
    expect(quantityLimit(soldOut)).toBe(0);
    expect(quantityLimit(undefined)).toBe(0);
  });
});

describe('summarizeCart', () => {
  it('totals lines in cents', () => {
    const summary = summarizeCart(
      new Map([
        [plenty.sku, 2],
        [other.sku, 1],
        ['PDV-NOPE', 4],
      ])
    );
    expect(summary.lines).toEqual([
      { product: getProduct(plenty.sku), quantity: 2, total: plenty.price * 2 },
      { product: getProduct(other.sku), quantity: 1, total: other.price },
    ]);
    expect(summary.count).toBe(3);
    expect(summary.subtotal).toBe(plenty.price * 2 + other.price);
  });

  it('is zero for an empty cart', () => {
    expect(summarizeCart(new Map())).toEqual({ lines: [], count: 0, subtotal: 0 });
  });
});
