import { useSyncExternalStore } from 'react';
import { getProduct } from './catalog.js';

// The shopping cart: an external store over localStorage, like favorites (see
// ../hooks.js), so the prerendered page hydrates with an empty cart and then
// switches to the saved one. It's kept in sync across tabs. It holds SKU →
// quantity in the order items were added. Saved data is checked against the
// catalog on read: unknown or sold-out SKUs are dropped and quantities are
// capped at what's in stock.

export const CART_KEY = 'pokedev-cart';
// The most of one SKU a single order can hold.
export const MAX_PER_LINE = 10;

const EMPTY = new Map();
const listeners = new Set();
let cart; // cached snapshot; undefined means "re-read from storage"

// How many of a product the cart can hold.
export const quantityLimit = (product) => (product ? Math.min(product.stock, MAX_PER_LINE) : 0);

function sanitize(entries) {
  const next = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!Array.isArray(entry)) continue;
    const [sku, quantity] = entry;
    const limit = quantityLimit(getProduct(sku));
    if (!Number.isInteger(quantity) || quantity < 1 || limit === 0) continue;
    // Repeated SKUs (hand-edited storage) add up, still within the limit.
    next.set(sku, Math.min((next.get(sku) ?? 0) + quantity, limit));
  }
  return next;
}

function readCart() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(CART_KEY) || '[]'));
  } catch {
    return new Map();
  }
}

const getCart = () => (cart ??= readCart());

function notify() {
  for (const listener of listeners) listener();
}

function write(next) {
  cart = next;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify([...next]));
  } catch {
    /* storage unavailable — the cart lasts until reload */
  }
  notify();
}

// Keeps tabs in sync. `key` is null when storage was cleared.
function handleStorage(e) {
  if (e.key !== CART_KEY && e.key !== null) return;
  cart = undefined;
  notify();
}

function subscribe(listener) {
  if (listeners.size === 0) window.addEventListener('storage', handleStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', handleStorage);
      cart = undefined;
    }
  };
}

// Sets a line's quantity, capped at the product's limit; 0 removes it.
export function setQuantity(sku, quantity) {
  const current = getCart();
  const limit = quantityLimit(getProduct(sku));
  const clamped = Math.max(0, Math.min(Math.trunc(quantity) || 0, limit));
  if ((current.get(sku) ?? 0) === clamped) return;
  const next = new Map(current);
  if (clamped === 0) next.delete(sku);
  else next.set(sku, clamped);
  write(next);
}

export const addToCart = (sku, quantity = 1) => setQuantity(sku, (getCart().get(sku) ?? 0) + quantity);

export const removeFromCart = (sku) => setQuantity(sku, 0);

export function clearCart() {
  if (getCart().size > 0) write(new Map());
}

export function useCart() {
  return useSyncExternalStore(subscribe, getCart, () => EMPTY);
}

// The cart's lines with their products and totals (in cents).
export function summarizeCart(items) {
  const lines = [];
  let count = 0;
  let subtotal = 0;
  for (const [sku, quantity] of items) {
    const product = getProduct(sku);
    if (!product) continue;
    const total = product.price * quantity;
    lines.push({ product, quantity, total });
    count += quantity;
    subtotal += total;
  }
  return { lines, count, subtotal };
}
