// The bundled snapshot itself rather than data.js's POKEDEX, so the catalog
// stays the same when tests mock a shorter Pokédex.
import POKEDEX from '../data/pokedex.json';

// The demo store's catalog: simulated SKUs for trading cards, sealed product
// and merchandise. Nothing here is for sale. The expansions are made up, and
// prices and stock levels are invented. Every product features a Pokémon so
// it can reuse that Pokémon's artwork.
//
// Everything is generated from a fixed seed, so the catalog is the same on
// every load. The prerendered page and the hydrated app agree on it, and
// tests can rely on it. It's generated on first use, so visits that never
// touch the shop don't pay for it.

// Display labels for categories, kinds and rarities are `shop.*` messages
// (src/i18n/messages/), keyed by these ids.
export const CATEGORIES = ['singles', 'sealed', 'collectibles', 'lifestyle', 'accessories'];

export const RARITIES = ['common', 'uncommon', 'rare', 'holoRare', 'ultraRare', 'secretRare'];

// Fictional expansions. `types` picks which Pokémon appear in the set, and
// `mascot` is the artwork on its sealed product.
export const SETS = [
  { code: 'EMT', name: 'Ember Tides', size: 186, types: ['fire', 'water'], mascot: 6 },
  { code: 'VRE', name: 'Verdant Echoes', size: 172, types: ['grass', 'bug'], mascot: 3 },
  { code: 'STL', name: 'Storm Legends', size: 204, types: ['electric', 'flying'], mascot: 145 },
  { code: 'CRY', name: 'Crystal Depths', size: 168, types: ['ice', 'rock', 'ground'], mascot: 131 },
  { code: 'SHB', name: 'Shadow Bloom', size: 192, types: ['ghost', 'dark', 'poison'], mascot: 94 },
  { code: 'CLR', name: 'Celestial Rift', size: 210, types: ['psychic', 'dragon', 'fairy', 'steel'], mascot: 384 },
];

// Single cards per set, by rarity (most common first).
const SINGLES_PER_RARITY = { common: 5, uncommon: 5, rare: 4, holoRare: 3, ultraRare: 2, secretRare: 1 };

// Price ranges in cents.
const RARITY_PRICES = {
  common: [25, 75],
  uncommon: [50, 150],
  rare: [150, 500],
  holoRare: [400, 1500],
  ultraRare: [1500, 6000],
  secretRare: [6000, 25000],
};

const SEALED = [
  { kind: 'boosterPack', code: 'BP', price: 499 },
  { kind: 'boosterBundle', code: 'BB', price: 2699 },
  { kind: 'trainerBox', code: 'TB', price: 4999 },
  { kind: 'boosterBox', code: 'BX', price: 14999 },
];

const MERCH = [
  { kind: 'plush', code: 'PLU', category: 'collectibles', price: 2499 },
  { kind: 'figure', code: 'FIG', category: 'collectibles', price: 1499 },
  { kind: 'pin', code: 'PIN', category: 'collectibles', price: 999 },
  { kind: 'cap', code: 'CAP', category: 'lifestyle', price: 2799 },
  { kind: 'tote', code: 'TOT', category: 'lifestyle', price: 1999 },
  { kind: 'mug', code: 'MUG', category: 'lifestyle', price: 1699 },
  { kind: 'poster', code: 'PST', category: 'lifestyle', price: 1299 },
  { kind: 'sleeves', code: 'SLV', category: 'accessories', price: 899 },
  { kind: 'deckBox', code: 'DBX', category: 'accessories', price: 1199 },
  { kind: 'binder', code: 'BND', category: 'accessories', price: 2999 },
  { kind: 'playmat', code: 'MAT', category: 'accessories', price: 3499 },
];
const MERCH_PER_KIND = 5;

// Fan favorites that merchandise is made of.
const MERCH_POKEMON = [
  1, 4, 7, 25, 39, 52, 54, 94, 129, 133, 143, 150, 151, 175, 196, 197, 249, 251, 282, 384, 393, 445, 448, 570, 607,
  658, 700, 722, 778, 823, 887, 906, 909, 912, 925, 1000,
];

// Most products are stocked; a few are low or sold out, to show those states.
export const LOW_STOCK = 5;
const MAX_STOCK = 40;
const SOLD_OUT_CHANCE = 0.08;

// mulberry32: a small, fast seeded PRNG returning floats in [0, 1).
function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEED = 0x5eed_2026;

function generate() {
  const random = createRandom(SEED);
  const between = (min, max) => min + Math.floor(random() * (max - min + 1));
  const stock = () => (random() < SOLD_OUT_CHANCE ? 0 : between(1, MAX_STOCK));
  // `count` distinct items from `pool`, in random order.
  const pick = (pool, count) => {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
  };
  // Shelf prices: x.99 from $1 up, else a multiple of 5¢.
  const shelfPrice = ([min, max]) => {
    const cents = between(min, max);
    return cents >= 100 ? Math.floor(cents / 100) * 100 + 99 : Math.round(cents / 5) * 5;
  };

  const products = [];

  for (const set of SETS) {
    const rarities = RARITIES.flatMap((rarity) => Array(SINGLES_PER_RARITY[rarity]).fill(rarity));
    const pokemon = pick(
      POKEDEX.filter((p) => p.types.some((type) => set.types.includes(type))),
      rarities.length
    );
    // Card numbers rise with rarity; secret rares are numbered past the set size.
    const regular = rarities.filter((rarity) => rarity !== 'secretRare').length;
    const numbers = pick(
      Array.from({ length: set.size }, (_, i) => i + 1),
      regular
    ).sort((a, b) => a - b);
    let secret = set.size;
    rarities.forEach((rarity, i) => {
      const number = rarity === 'secretRare' ? ++secret : numbers[i];
      products.push({
        sku: `PDV-CRD-${set.code}-${String(number).padStart(3, '0')}`,
        category: 'singles',
        kind: 'single',
        pokemonId: pokemon[i].id,
        set: set.code,
        number,
        rarity,
        price: shelfPrice(RARITY_PRICES[rarity]),
        stock: stock(),
      });
    });

    for (const { kind, code, price } of SEALED) {
      products.push({
        sku: `PDV-SLD-${set.code}-${code}`,
        category: 'sealed',
        kind,
        pokemonId: set.mascot,
        set: set.code,
        price,
        stock: stock(),
      });
    }
  }

  for (const { kind, code, category, price } of MERCH) {
    for (const id of pick(MERCH_POKEMON, MERCH_PER_KIND)) {
      products.push({
        sku: `PDV-${code}-${String(id).padStart(4, '0')}`,
        category,
        kind,
        pokemonId: id,
        price,
        stock: stock(),
      });
    }
  }

  // "Featured" order: a fixed shuffle, so the default view mixes categories.
  const order = new Map(pick(products, products.length).map((product, i) => [product.sku, i]));
  return products.map((product) => Object.freeze({ ...product, rank: order.get(product.sku) }));
}

let catalog;
export const getCatalog = () => (catalog ??= Object.freeze(generate()));

let bySku;
export function getProduct(sku) {
  bySku ??= new Map(getCatalog().map((product) => [product.sku, product]));
  return bySku.get(sku);
}

export const getSet = (code) => SETS.find((set) => set.code === code);

// Prices are whole cents, shown in US dollars in the reader's number format.
const priceFormats = new Map();
export function formatPrice(cents, locale = 'en') {
  if (!priceFormats.has(locale)) {
    priceFormats.set(locale, new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }));
  }
  return priceFormats.get(locale).format(cents / 100);
}
