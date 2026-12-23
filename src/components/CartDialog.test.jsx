import { act, render, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../i18n/index.js';
import { CART_KEY } from '../shop/cart.js';
import { formatPrice, getCatalog, getProduct } from '../shop/catalog.js';
import CartDialog from './CartDialog.jsx';

// A booster pack ($4.99) and a booster box ($149.99), both well stocked.
const PACK = 'PDV-SLD-EMT-BP';
const BOX = 'PDV-SLD-EMT-BX';
const stored = () => JSON.parse(localStorage.getItem(CART_KEY));

function setup(entries) {
  if (entries) localStorage.setItem(CART_KEY, JSON.stringify(entries));
  const onClose = vi.fn();
  const utils = render(<CartDialog onClose={onClose} />);
  const line = (name) => utils.getByText(name).closest('li');
  return { ...utils, onClose, line };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  await act(() => setLocale('en'));
});

describe('CartDialog', () => {
  it('opens as a modal titled for the cart', () => {
    const { getByRole } = setup();
    const dialog = getByRole('dialog', { name: 'Your cart' });
    expect(dialog).toHaveAttribute('open');
  });

  it('says when the cart is empty and links to the shop', () => {
    const { getByText, getByRole } = setup();
    expect(getByText('Your cart is empty.')).toBeInTheDocument();
    expect(getByRole('link', { name: 'Browse the shop' })).toHaveAttribute('href', '#shop');
    expect(getByRole('button', { name: 'Close cart' })).toBeInTheDocument();
  });

  it('lists each line with its price, quantity and total, and the subtotal', () => {
    const { getByText, line } = setup([
      [PACK, 3],
      [BOX, 1],
    ]);
    const pack = within(line('Ember Tides Booster Pack'));
    expect(pack.getByText(PACK)).toBeInTheDocument();
    expect(pack.getByText('$4.99 each')).toBeInTheDocument();
    expect(pack.getByRole('group', { name: 'Quantity of Ember Tides Booster Pack' })).toHaveTextContent('3');
    expect(pack.getByText('$14.97')).toBeInTheDocument();
    expect(getByText('Subtotal').nextSibling).toHaveTextContent('$164.96');
    expect(getByText('Free standard shipping on orders of $50.00 or more.')).toBeInTheDocument();
  });

  it('changes quantities within the limits, and removes lines', async () => {
    const { line, getByText } = setup([[PACK, 1]]);
    const pack = () => within(line('Ember Tides Booster Pack'));
    expect(pack().getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();

    await userEvent.click(pack().getByRole('button', { name: 'Increase quantity' }));
    expect(stored()).toEqual([[PACK, 2]]);
    await userEvent.click(pack().getByRole('button', { name: 'Decrease quantity' }));
    expect(stored()).toEqual([[PACK, 1]]);

    await userEvent.click(pack().getByRole('button', { name: 'Remove' }));
    expect(stored()).toEqual([]);
    expect(getByText('Your cart is empty.')).toBeInTheDocument();
  });

  it('stops increasing at what is in stock', () => {
    const low = getCatalog().find((p) => p.stock > 0 && p.stock <= 5);
    const { getByRole } = setup([[low.sku, low.stock]]);
    const increase = within(getByRole('listitem')).getByRole('button', { name: 'Increase quantity' });
    expect(increase).toBeDisabled();
  });

  it('checks out with a shipping choice, without asking for payment details', async () => {
    const { getByRole, getByText, queryByRole } = setup([[PACK, 2]]);
    await userEvent.click(getByRole('button', { name: 'Checkout' }));

    expect(getByRole('heading', { name: 'Checkout' })).toHaveFocus();
    expect(getByText(/^This is a demo checkout\. No payment or personal details are collected/)).toBeInTheDocument();
    expect(queryByRole('textbox')).not.toBeInTheDocument();

    // $9.98 is under the free-shipping threshold.
    expect(getByRole('radio', { name: /^Standard/ })).toBeChecked();
    expect(getByText('Items (2)').nextSibling).toHaveTextContent('$9.98');
    expect(getByText('Total').nextSibling).toHaveTextContent('$14.97');
    await userEvent.click(getByRole('radio', { name: /^Express/ }));
    expect(getByText('Total').nextSibling).toHaveTextContent('$22.97');

    await userEvent.click(getByRole('button', { name: 'Place demo order' }));
    expect(getByRole('heading', { name: 'Order placed' })).toHaveFocus();
    expect(getByText(/^Demo order PDV-[2-9A-HJ-NP-Z]{8} is confirmed\. Nothing was charged/)).toBeInTheDocument();
    expect(getByText('Total').nextSibling).toHaveTextContent('$22.97');
    expect(stored()).toEqual([]);
  });

  it('ships free over the threshold', async () => {
    const { getByRole, getByText } = setup([[BOX, 1]]);
    await userEvent.click(getByRole('button', { name: 'Checkout' }));
    expect(within(getByRole('radio', { name: /^Standard/ }).closest('label')).getByText('Free')).toBeInTheDocument();
    expect(getByText('Total').nextSibling).toHaveTextContent(formatPrice(getProduct(BOX).price));
  });

  it('goes back from checkout to the cart', async () => {
    const { getByRole } = setup([[PACK, 1]]);
    await userEvent.click(getByRole('button', { name: 'Checkout' }));
    await userEvent.click(getByRole('button', { name: 'Back to cart' }));
    expect(getByRole('heading', { name: 'Your cart' })).toHaveFocus();
  });

  it('closes from the close button and from Esc', async () => {
    const first = setup([[PACK, 1]]);
    await userEvent.click(first.getByRole('button', { name: 'Close cart' }));
    await waitFor(() => expect(first.onClose).toHaveBeenCalled());
    first.unmount();

    const second = setup();
    const dialog = second.getByRole('dialog');
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(second.onClose).toHaveBeenCalled());
  });

  it('is translated', async () => {
    await act(() => setLocale('de'));
    const { getByRole } = setup([[PACK, 1]]);
    expect(getByRole('dialog', { name: 'Dein Warenkorb' })).toHaveTextContent('Ember Tides Booster');
    expect(getByRole('button', { name: 'Zur Kasse' })).toBeInTheDocument();
  });
});
