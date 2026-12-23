import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { PAGE_SIZE } from './constants.js';
import { POKEDEX } from './data.js';
import { useFavorites } from './hooks.js';
import { useI18n } from './i18n/index.js';
import { normalize } from './search.js';
import { useCart } from './shop/cart.js';
import { useView } from './view.js';
import CartDialog from './components/CartDialog.jsx';
import DetailModal from './components/DetailModal.jsx';
import Header from './components/Header.jsx';
import Pokeball from './components/Pokeball.jsx';
import PokemonCard from './components/PokemonCard.jsx';
import Shop from './components/Shop.jsx';
import TypeFilter from './components/TypeFilter.jsx';

export default function App() {
  const i18n = useI18n();
  const { t, formatNumber } = i18n;
  const [favorites, toggleFavorite] = useFavorites();
  const view = useView();
  const cart = useCart();
  const cartCount = useMemo(() => [...cart.values()].reduce((sum, n) => sum + n, 0), [cart]);
  const [search, setSearch] = useState('');
  // The header's search box searches whichever page is showing.
  const [shopSearch, setShopSearch] = useState('');
  // The input updates immediately; the grid catches up at lower priority.
  const query = useDeferredValue(normalize(search));
  const [selectedType, setSelectedType] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const searchRef = useRef(null);
  const sentinelRef = useRef(null);

  // Names match in the current language and in English. A query can't
  // contain the newline, so a match never spans both. Built on the first
  // search in a language, to keep the work out of startup.
  const getSearchKeys = useMemo(() => {
    let keys;
    return () =>
      (keys ??= new Map(POKEDEX.map((p) => [p.id, `${normalize(i18n.pokemonName(p))}\n${normalize(p.name)}`])));
  }, [i18n]);

  // Only a dependency while filtering by favorites, so toggling a heart
  // otherwise leaves the list (and every other card) untouched.
  const favoritesFilter = showFavorites ? favorites : null;
  const visible = useMemo(() => {
    const searchKeys = query ? getSearchKeys() : null;
    return POKEDEX.filter(
      (p) =>
        (!selectedType || p.types.includes(selectedType)) &&
        (!favoritesFilter || favoritesFilter.has(p.id)) &&
        (!searchKeys || searchKeys.get(p.id).includes(query) || String(p.id) === query)
    );
  }, [selectedType, favoritesFilter, query, getSearchKeys]);
  const slice = useMemo(() => visible.slice(0, page * PAGE_SIZE), [visible, page]);
  const hasMore = slice.length < visible.length;

  // Load the next page once the sentinel nears the viewport. Re-observing
  // after each page keeps going if the sentinel is still in range (tall screens).
  useEffect(() => {
    if (!hasMore) return;
    const target = sentinelRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setPage((p) => p + 1);
      },
      { rootMargin: '600px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, page]);

  // "/" focuses the search field from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A new page starts at the top. Skipped on the first render, which keeps
  // the browser's own scroll restoration.
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    window.scrollTo(0, 0);
  }, [view]);

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };
  const handleSelectType = (type) => {
    setSelectedType((prev) => (prev === type ? '' : type));
    setPage(1);
  };
  const handleToggleFavorites = () => {
    setShowFavorites((v) => !v);
    setPage(1);
  };
  const handleClearFilters = () => {
    setSearch('');
    setSelectedType('');
    setShowFavorites(false);
    setPage(1);
  };

  const [footerBefore, footerAfter] = t('footer.text').split('{source}');

  return (
    <>
      <Header
        view={view}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        search={view === 'shop' ? shopSearch : search}
        onSearchChange={view === 'shop' ? setShopSearch : handleSearch}
        searchRef={searchRef}
        showFavorites={showFavorites}
        onToggleFavorites={handleToggleFavorites}
        favoriteCount={favorites.size}
      />
      <div className="container">
        {view === 'shop' ? (
          <Shop search={shopSearch} onClearSearch={() => setShopSearch('')} />
        ) : (
          <>
            <TypeFilter selected={selectedType} onSelect={handleSelectType} />

            <main>
              {visible.length === 0 ? (
                <div className="empty">
                  <Pokeball size={56} />
                  <p>{t(showFavorites ? 'results.emptyFavorites' : 'results.empty')}</p>
                  <button type="button" className="button" onClick={handleClearFilters}>
                    {t('results.clear')}
                  </button>
                </div>
              ) : (
                <>
                  <p className="results">
                    {t('results.count', { shown: formatNumber(slice.length), total: formatNumber(visible.length) })}
                  </p>
                  <div className="grid">
                    {slice.map((p, i) => (
                      <PokemonCard
                        key={p.id}
                        pokemon={p}
                        index={i}
                        isFavorite={favorites.has(p.id)}
                        onToggleFavorite={toggleFavorite}
                        onSelect={setSelectedId}
                      />
                    ))}
                  </div>
                  {hasMore && (
                    <div ref={sentinelRef} className="loading-more">
                      <Pokeball size={26} spinning />
                      {t('results.loadingMore')}
                    </div>
                  )}
                </>
              )}
            </main>
          </>
        )}

        <footer className="footer">
          {footerBefore}
          <a href="https://pokeapi.co" target="_blank" rel="noreferrer">
            PokéAPI
          </a>
          {footerAfter}
        </footer>
      </div>

      {view === 'pokedex' && selectedId && (
        <DetailModal
          id={selectedId}
          isFavorite={favorites.has(selectedId)}
          onToggleFavorite={toggleFavorite}
          onClose={() => setSelectedId(null)}
          onNavigate={setSelectedId}
        />
      )}

      {cartOpen && <CartDialog onClose={() => setCartOpen(false)} />}
    </>
  );
}
