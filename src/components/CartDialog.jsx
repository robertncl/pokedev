import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { thumbUrl } from '../constants.js';
import { useI18n } from '../i18n/index.js';
import { viewHref } from '../view.js';
import { clearCart, quantityLimit, removeFromCart, setQuantity, summarizeCart, useCart } from '../shop/cart.js';
import { formatPrice } from '../shop/catalog.js';
import {
  createOrderNumber,
  FREE_SHIPPING_FROM,
  orderTotals,
  SHIPPING_METHODS,
  shippingCost,
} from '../shop/checkout.js';
import { productName } from '../shop/labels.js';
import { CloseIcon } from './Icons.jsx';
import Pokeball from './Pokeball.jsx';
import { useModalDialog } from './useModalDialog.js';

function CartLine({ line }) {
  const i18n = useI18n();
  const { t, formatNumber, locale } = i18n;
  const { product, quantity, total } = line;
  const name = productName(product, i18n);
  const nameId = useId();
  const limit = quantityLimit(product);

  return (
    <li className="cart-line">
      <div className="dish cart-thumb">
        <img className="sprite" src={thumbUrl(product.pokemonId)} alt="" width="256" height="256" draggable="false" />
      </div>
      <div className="cart-line-info">
        <p id={nameId} className="cart-line-name">
          {name}
        </p>
        <p className="card-id">{product.sku}</p>
        <p className="cart-line-each">{t('cart.each', { price: formatPrice(product.price, locale) })}</p>
      </div>
      <div className="cart-line-controls">
        <div className="stepper" role="group" aria-label={t('cart.quantity', { name })}>
          <button
            type="button"
            className="icon-button"
            data-variant="default"
            onClick={() => setQuantity(product.sku, quantity - 1)}
            disabled={quantity <= 1}
            aria-label={t('cart.decrease')}
          >
            −
          </button>
          <output className="stepper-value">{formatNumber(quantity)}</output>
          <button
            type="button"
            className="icon-button"
            data-variant="default"
            onClick={() => setQuantity(product.sku, quantity + 1)}
            disabled={quantity >= limit}
            aria-label={t('cart.increase')}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="link-button"
          onClick={() => removeFromCart(product.sku)}
          aria-describedby={nameId}
        >
          {t('cart.remove')}
        </button>
      </div>
      <p className="cart-line-total">{formatPrice(total, locale)}</p>
    </li>
  );
}

function SummaryRow({ label, value, strong }) {
  return (
    <div className={strong ? 'summary-row total' : 'summary-row'}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

// The cart and a demo checkout, in one dialog: review the cart, pick a
// shipping speed, then "place" the order. No payment or personal details
// are asked for; placing an order empties the cart and shows a made-up
// order number.
export default function CartDialog({ onClose }) {
  const { t, formatNumber, locale } = useI18n();
  const { requestClose, dialogProps } = useModalDialog();
  const cart = useCart();
  const { lines, count, subtotal } = useMemo(() => summarizeCart(cart), [cart]);
  const [step, setStep] = useState('cart');
  const [shipping, setShipping] = useState('standard');
  const [order, setOrder] = useState(null);
  const titleId = useId();
  const price = (cents) => formatPrice(cents, locale);

  const placeOrder = () => {
    setOrder({ number: createOrderNumber(), ...orderTotals(subtotal, shipping) });
    clearCart();
    setStep('done');
  };

  // An emptied cart (e.g. from another tab) has nothing to check out.
  const current = step !== 'done' && lines.length === 0 ? 'cart' : step;
  const title = { cart: 'cart.title', checkout: 'checkout.title', done: 'checkout.doneTitle' }[current];

  // Moving between steps replaces the button that had focus, so focus the
  // new step's title (the dialog focuses its first control on open).
  const titleRef = useRef(null);
  const shownStep = useRef(current);
  useEffect(() => {
    if (shownStep.current === current) return;
    shownStep.current = current;
    titleRef.current.focus();
  }, [current]);

  let body;
  if (current === 'done') {
    body = (
      <div className="cart-done">
        <Pokeball size={48} />
        <p>{t('checkout.done', { number: order.number })}</p>
        <dl className="summary">
          <SummaryRow label={t('checkout.total')} value={price(order.total)} strong />
        </dl>
        <button type="button" className="button" data-variant="primary" onClick={requestClose}>
          {t('checkout.continue')}
        </button>
      </div>
    );
  } else if (lines.length === 0) {
    body = (
      <div className="cart-done">
        <Pokeball size={48} />
        <p>{t('cart.empty')}</p>
        <a className="button" href={viewHref('shop')} onClick={requestClose}>
          {t('cart.browse')}
        </a>
      </div>
    );
  } else if (current === 'cart') {
    body = (
      <>
        <ul className="cart-lines">
          {lines.map((line) => (
            <CartLine key={line.product.sku} line={line} />
          ))}
        </ul>
        <dl className="summary">
          <SummaryRow label={t('cart.subtotal')} value={price(subtotal)} strong />
        </dl>
        <p className="muted cart-hint">{t('cart.freeShipping', { amount: price(FREE_SHIPPING_FROM) })}</p>
        <div className="cart-actions">
          <button type="button" className="button" data-variant="primary" onClick={() => setStep('checkout')}>
            {t('cart.checkout')}
          </button>
        </div>
      </>
    );
  } else {
    const totals = orderTotals(subtotal, shipping);
    body = (
      <>
        <p className="shop-notice">{t('checkout.notice')}</p>
        <fieldset className="shipping">
          <legend className="filter-label">{t('checkout.shipping')}</legend>
          {SHIPPING_METHODS.map((method) => {
            const cost = shippingCost(method, subtotal);
            return (
              <label key={method} className="shipping-option">
                <input
                  type="radio"
                  name="shipping"
                  value={method}
                  checked={shipping === method}
                  onChange={() => setShipping(method)}
                />
                <span>{t(`checkout.${method}`)}</span>
                <span className="shipping-price">{cost === 0 ? t('checkout.free') : price(cost)}</span>
              </label>
            );
          })}
        </fieldset>
        <dl className="summary">
          <SummaryRow label={t('checkout.items', { count: formatNumber(count) })} value={price(totals.subtotal)} />
          <SummaryRow
            label={t('checkout.shipping')}
            value={totals.shipping === 0 ? t('checkout.free') : price(totals.shipping)}
          />
          <SummaryRow label={t('checkout.total')} value={price(totals.total)} strong />
        </dl>
        <div className="cart-actions">
          <button type="button" className="button" onClick={() => setStep('cart')}>
            {t('checkout.back')}
          </button>
          <button type="button" className="button" data-variant="primary" onClick={placeOrder}>
            {t('checkout.place')}
          </button>
        </div>
      </>
    );
  }

  return (
    <dialog {...dialogProps} className="modal cart-modal" aria-labelledby={titleId} onClose={onClose}>
      <div className="modal-body">
        <div className="modal-header">
          <h2 ref={titleRef} id={titleId} className="modal-title" tabIndex={-1}>
            {t(title)}
          </h2>
          <button
            type="button"
            className="icon-button lg"
            data-variant="default"
            onClick={requestClose}
            aria-label={t('cart.close')}
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="cart-body">{body}</div>
      </div>
    </dialog>
  );
}
