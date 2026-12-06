// Pricing for the demo checkout. Amounts are in cents. Nothing here takes
// payment: placing an order just produces a made-up order number.

export const SHIPPING_METHODS = ['standard', 'express'];

const SHIPPING = {
  standard: { price: 499, freeFrom: 5000 },
  express: { price: 1299, freeFrom: Infinity },
};

// What standard shipping is free from.
export const FREE_SHIPPING_FROM = SHIPPING.standard.freeFrom;

export function shippingCost(method, subtotal) {
  const { price, freeFrom } = SHIPPING[method] ?? SHIPPING.standard;
  return subtotal >= freeFrom ? 0 : price;
}

export function orderTotals(subtotal, method) {
  const shipping = subtotal > 0 ? shippingCost(method, subtotal) : 0;
  return { subtotal, shipping, total: subtotal + shipping };
}

// e.g. "PDV-7K2M9QXA". Readable characters only (no 0/O or 1/I).
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function createOrderNumber(random = Math.random) {
  let id = '';
  for (let i = 0; i < 8; i++) id += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `PDV-${id}`;
}
