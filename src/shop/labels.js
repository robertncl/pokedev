import { getPokemon } from '../data.js';
import { getSet } from './catalog.js';

// Display text for products, from `shop.*` messages and the current
// language's Pokémon names. `i18n` is the value of useI18n().

export function productName(product, { t, pokemonName }) {
  const pokemon = getPokemon(product.pokemonId);
  if (product.kind === 'single') return pokemonName(pokemon);
  if (product.category === 'sealed') return t(`shop.kind.${product.kind}`, { set: getSet(product.set).name });
  return t(`shop.kind.${product.kind}`, { name: pokemonName(pokemon) });
}

// e.g. "Ember Tides · 025/186 · Holo Rare", for single cards only.
export function cardDetail(product, { t }) {
  if (product.kind !== 'single') return null;
  const set = getSet(product.set);
  const number = `${String(product.number).padStart(3, '0')}/${set.size}`;
  return `${set.name} · ${number} · ${t(`shop.rarity.${product.rarity}`)}`;
}
