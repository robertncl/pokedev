import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { formatName, PAGE_SIZE } from '../constants.js';
import { getPokemon } from '../data.js';
import { useI18n } from '../i18n/index.js';
import { normalize } from '../search.js';
import { addToCart, useCart } from '../shop/cart.js';
import { CATEGORIES, getCatalog, getSet } from '../shop/catalog.js';
import { productName } from '../shop/labels.js';
import Pokeball from './Pokeball.jsx';
import ProductCard from './ProductCard.jsx';
import { Chip } from './TypeFilter.jsx';

export const SORTS = ['featured', 'priceAsc', 'priceDesc', 'name'];

// The demo store: the simulated catalog with category, stock and sort
// filters, searched from the header's search box.
export default function Shop({ search, onClearSearch }) {
  const i18n = useI18n();
  const { t, formatNumber, locale } = i18n;
  const cart = useCart();
  const query = useDeferredValue(normalize(search));
  const [category, setCategory] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState('featured');
  const [announcement, setAnnouncement] = useState('');

  // Names in the current language, plus what else a search should find:
  // the English Pokémon name, the SKU and the set name.
  const products = useMemo(
    () =>
      getCatalog().map((product) => {
        const name = productName(product, i18n);
        const extra = [formatName(getPokemon(product.pokemonId).name), product.sku, getSet(product.set)?.name ?? ''];
        return { product, name, key: [name, ...extra].map(normalize).join('\n') };
      }),
    [i18n]
  );

  const visible = useMemo(() => {
    const matches = products.filter(
      ({ product, key }) =>
        (!category || product.category === category) &&
        (!inStockOnly || product.stock > 0) &&
        (!query || key.includes(query))
    );
    const collator = new Intl.Collator(locale);
    const compare = {
      featured: (a, b) => a.product.rank - b.product.rank,
      priceAsc: (a, b) => a.product.price - b.product.price || a.product.rank - b.product.rank,
      priceDesc: (a, b) => b.product.price - a.product.price || a.product.rank - b.product.rank,
      name: (a, b) => collator.compare(a.name, b.name) || a.product.rank - b.product.rank,
    }[sort];
    return matches.sort(compare);
  }, [products, category, inStockOnly, query, sort, locale]);

  // "Show more" pages through the results; any filter change starts over.
  const filterKey = [query, category, inStockOnly, sort].join('|');
  const [paging, setPaging] = useState({ key: filterKey, limit: PAGE_SIZE });
  const limit = paging.key === filterKey ? paging.limit : PAGE_SIZE;
  const slice = visible.slice(0, limit);

  const handleAdd = useCallback(
    (product, name) => {
      addToCart(product.sku);
      setAnnouncement(t('shop.added', { name }));
    },
    [t]
  );

  const handleClear = () => {
    setCategory('');
    setInStockOnly(false);
    onClearSearch();
  };

  return (
    <>
      <p className="shop-notice">{t('shop.notice')}</p>

      <div className="type-filter shop-filters">
        <div className="shop-filter-group" role="group" aria-labelledby="shop-category-label">
          <span id="shop-category-label" className="filter-label">
            {t('shop.category.label')}
          </span>
          <div className="chips">
            <Chip checked={category === ''} onClick={() => setCategory('')}>
              {t('shop.category.all')}
            </Chip>
            {CATEGORIES.map((id) => (
              <Chip key={id} checked={category === id} onClick={() => setCategory((prev) => (prev === id ? '' : id))}>
                {t(`shop.category.${id}`)}
              </Chip>
            ))}
          </div>
        </div>
        <div className="shop-options">
          <Chip checked={inStockOnly} onClick={() => setInStockOnly((v) => !v)}>
            {t('shop.inStockOnly')}
          </Chip>
          <label className="sort">
            <span className="filter-label">{t('shop.sort.label')}</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.currentTarget.value)}>
              {SORTS.map((id) => (
                <option key={id} value={id}>
                  {t(`shop.sort.${id}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <main>
        {visible.length === 0 ? (
          <div className="empty">
            <Pokeball size={56} />
            <p>{t('shop.empty')}</p>
            <button type="button" className="button" onClick={handleClear}>
              {t('results.clear')}
            </button>
          </div>
        ) : (
          <>
            <p className="results">
              {t('shop.results', { shown: formatNumber(slice.length), total: formatNumber(visible.length) })}
            </p>
            <div className="grid">
              {slice.map(({ product, name }, i) => (
                <ProductCard
                  key={product.sku}
                  product={product}
                  name={name}
                  inCart={cart.get(product.sku) ?? 0}
                  index={i}
                  onAdd={handleAdd}
                />
              ))}
            </div>
            {slice.length < visible.length && (
              <div className="show-more">
                <button
                  type="button"
                  className="button"
                  onClick={() => setPaging({ key: filterKey, limit: limit + PAGE_SIZE })}
                >
                  {t('shop.showMore')}
                </button>
              </div>
            )}
          </>
        )}
        <p className="visually-hidden" role="status">
          {announcement}
        </p>
      </main>
    </>
  );
}
