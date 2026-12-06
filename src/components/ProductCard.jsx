import { memo, useId } from 'react';
import { thumbUrl } from '../constants.js';
import { useI18n } from '../i18n/index.js';
import { quantityLimit } from '../shop/cart.js';
import { formatPrice, LOW_STOCK } from '../shop/catalog.js';
import { cardDetail } from '../shop/labels.js';

// As in the Pokédex grid, the first couple of rows load their artwork
// right away and the rest lazy-load.
const EAGER_CARDS = 10;

function stockLevel(stock) {
  if (stock === 0) return 'out';
  return stock <= LOW_STOCK ? 'low' : 'in';
}

function ProductCard({ product, name, inCart, index, onAdd }) {
  const i18n = useI18n();
  const { t, formatNumber, locale } = i18n;
  const nameId = useId();
  const level = stockLevel(product.stock);
  const atLimit = level !== 'out' && inCart >= quantityLimit(product);
  const detail = cardDetail(product, i18n);

  let action = t('shop.add');
  if (level === 'out') action = t('shop.stock.out');
  else if (atLimit) action = t('shop.limit');

  return (
    <article className="card product" aria-labelledby={nameId}>
      <div className="dish">
        <img
          className="sprite"
          src={thumbUrl(product.pokemonId)}
          alt=""
          width="256"
          height="256"
          draggable="false"
          loading={index < EAGER_CARDS ? undefined : 'lazy'}
        />
        <span className="product-tag">{t(`shop.category.${product.category}`)}</span>
      </div>

      <div className="card-body">
        <h3 id={nameId} className="product-name">
          {name}
        </h3>
        {detail && <p className="product-detail">{detail}</p>}
        <p className="card-id">{product.sku}</p>
        <div className="product-buy">
          <span className="product-price">{formatPrice(product.price, locale)}</span>
          <span className="stock" data-level={level}>
            {level === 'low'
              ? t('shop.stock.low', { count: formatNumber(product.stock) })
              : t(level === 'out' ? 'shop.stock.out' : 'shop.stock.in')}
          </span>
        </div>
        {/* The product name is the description, so the button reads as
            "Add to cart, <name>". */}
        <button
          type="button"
          className="button"
          data-variant="primary"
          disabled={level === 'out' || atLimit}
          onClick={() => onAdd(product, name)}
          aria-describedby={nameId}
        >
          {action}
        </button>
        <p className="product-in-cart" aria-hidden={inCart === 0}>
          {inCart > 0 && t('shop.inCart', { count: formatNumber(inCart) })}
        </p>
      </div>
    </article>
  );
}

export default memo(ProductCard);
