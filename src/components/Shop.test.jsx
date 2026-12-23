import { render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CART_KEY, MAX_PER_LINE } from '../shop/cart.js';
import { formatPrice, getCatalog } from '../shop/catalog.js';
import Shop from './Shop.jsx';

const CATALOG = getCatalog();
const IN_STOCK = CATALOG.filter((p) => p.stock > 0).length;

function setup(search = '') {
  const onClearSearch = vi.fn();
  const utils = render(<Shop search={search} onClearSearch={onClearSearch} />);
  const products = () => utils.getAllByRole('article');
  const rerenderWith = (next) => utils.rerender(<Shop search={next} onClearSearch={onClearSearch} />);
  return { ...utils, products, rerenderWith, onClearSearch };
}

beforeEach(() => {
  localStorage.clear();
});

describe('Shop', () => {
  it('says it is a demo, and shows the first page of the catalog', () => {
    const { getByText, products } = setup();
    expect(getByText(/^Demo store: .*no payment is ever taken\.$/)).toBeInTheDocument();
    expect(getByText(`Showing 24 of ${CATALOG.length} products`)).toBeInTheDocument();
    expect(products()).toHaveLength(24);
  });

  it('shows each product’s name, SKU, price and stock', () => {
    const product = CATALOG.find((p) => p.sku === 'PDV-SLD-EMT-BP');
    const { getByRole } = setup('PDV-SLD-EMT-BP');
    const card = getByRole('article', { name: 'Ember Tides Booster Pack' });
    expect(within(card).getByText('PDV-SLD-EMT-BP')).toBeInTheDocument();
    expect(within(card).getByText(formatPrice(product.price))).toBeInTheDocument();
    expect(within(card).getByText('Sealed product')).toBeInTheDocument();
  });

  it('filters by category, and clicking it again shows everything', async () => {
    const { getByLabelText, getByText } = setup();
    await userEvent.click(getByLabelText('Sealed product'));
    expect(getByText('Showing 24 of 24 products')).toBeInTheDocument();
    await userEvent.click(getByLabelText('Sealed product'));
    expect(getByText(`Showing 24 of ${CATALOG.length} products`)).toBeInTheDocument();
  });

  it('hides sold-out products on request', async () => {
    const { getByLabelText, getByText } = setup();
    await userEvent.click(getByLabelText('In stock only'));
    expect(getByText(`Showing 24 of ${IN_STOCK} products`)).toBeInTheDocument();
  });

  it('searches by SKU, set and product name', () => {
    const { getByText, getByRole, rerenderWith } = setup('pdv sld emt');
    expect(getByText('Showing 4 of 4 products')).toBeInTheDocument();
    rerenderWith('ember tides');
    expect(getByText('Showing 24 of 24 products')).toBeInTheDocument();
    rerenderWith('Celestial Rift Booster Box');
    expect(getByRole('article', { name: 'Celestial Rift Booster Box' })).toBeInTheDocument();
  });

  it('sorts by price', async () => {
    const prices = CATALOG.map((p) => p.price);
    const { getByLabelText, products } = setup();
    const firstPrice = () => within(products()[0]).getByText(/^\$/).textContent;

    await userEvent.selectOptions(getByLabelText('Sort by'), 'priceAsc');
    expect(firstPrice()).toBe(formatPrice(Math.min(...prices)));
    await userEvent.selectOptions(getByLabelText('Sort by'), 'priceDesc');
    expect(firstPrice()).toBe(formatPrice(Math.max(...prices)));
  });

  it('shows more products on request, and starts over when the filters change', async () => {
    const { getByRole, getByText, getByLabelText } = setup();
    await userEvent.click(getByRole('button', { name: 'Show more' }));
    expect(getByText(`Showing 48 of ${CATALOG.length} products`)).toBeInTheDocument();
    await userEvent.click(getByLabelText('In stock only'));
    expect(getByText(`Showing 24 of ${IN_STOCK} products`)).toBeInTheDocument();
  });

  it('adds a product to the cart and announces it', async () => {
    const product = CATALOG.find((p) => p.sku === 'PDV-SLD-EMT-BP');
    expect(product.stock).toBeGreaterThan(0);
    const { getByRole } = setup('PDV-SLD-EMT-BP');
    const card = getByRole('article', { name: 'Ember Tides Booster Pack' });
    const add = within(card).getByRole('button', { name: 'Add to cart' });
    expect(add).toHaveAccessibleDescription('Ember Tides Booster Pack');

    await userEvent.click(add);
    expect(JSON.parse(localStorage.getItem(CART_KEY))).toEqual([['PDV-SLD-EMT-BP', 1]]);
    expect(within(card).getByText('1 in cart')).toBeInTheDocument();
    expect(getByRole('status')).toHaveTextContent('Added Ember Tides Booster Pack to your cart.');
  });

  it('cannot add sold-out products', () => {
    const soldOut = CATALOG.find((p) => p.stock === 0);
    const { products } = setup(soldOut.sku);
    const [card] = products();
    expect(within(card).getAllByText('Sold out')).toHaveLength(2);
    expect(within(card).getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('stops adding at the cart limit', () => {
    const product = CATALOG.find((p) => p.stock > MAX_PER_LINE);
    localStorage.setItem(CART_KEY, JSON.stringify([[product.sku, MAX_PER_LINE]]));
    const { products } = setup(product.sku);
    const [card] = products();
    expect(within(card).getByRole('button', { name: 'Cart limit reached' })).toBeDisabled();
    expect(within(card).getByText(`${MAX_PER_LINE} in cart`)).toBeInTheDocument();
  });

  it('flags low stock', () => {
    const low = CATALOG.find((p) => p.stock > 0 && p.stock <= 5);
    const { products } = setup(low.sku);
    expect(within(products()[0]).getByText(`Only ${low.stock} left`)).toBeInTheDocument();
  });

  it('shows an empty state that clears the filters', async () => {
    const { getByText, getByRole, getByLabelText, onClearSearch } = setup('no such thing');
    await userEvent.click(getByLabelText('In stock only'));
    expect(getByText('No products match your filters.')).toBeInTheDocument();
    await userEvent.click(getByRole('button', { name: 'Clear filters' }));
    expect(onClearSearch).toHaveBeenCalled();
    expect(getByLabelText('In stock only')).not.toBeChecked();
  });
});
