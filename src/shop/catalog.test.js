import { describe, expect, it } from 'vitest';
import { getPokemon } from '../data.js';
import { CATEGORIES, formatPrice, getCatalog, getProduct, getSet, RARITIES, SETS } from './catalog.js';

const CATALOG = getCatalog();

describe('catalog', () => {
  it('has unique, well-formed SKUs', () => {
    const skus = CATALOG.map((product) => product.sku);
    expect(new Set(skus).size).toBe(skus.length);
    for (const sku of skus) expect(sku).toMatch(/^PDV-[A-Z]{3}-[A-Z0-9-]+$/);
  });

  it('stocks every category', () => {
    for (const category of CATEGORIES) {
      expect(CATALOG.some((product) => product.category === category), category).toBe(true);
    }
    expect(CATALOG.every((product) => CATEGORIES.includes(product.category))).toBe(true);
  });

  it('features a real Pokémon on every product', () => {
    for (const product of CATALOG) expect(getPokemon(product.pokemonId), product.sku).toBeDefined();
  });

  it('prices everything in whole, positive cents', () => {
    for (const { sku, price } of CATALOG) {
      expect(Number.isInteger(price), sku).toBe(true);
      expect(price, sku).toBeGreaterThan(0);
    }
  });

  it('has stock levels from sold out to plenty', () => {
    const stock = CATALOG.map((product) => product.stock);
    expect(stock.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
    expect(stock).toContain(0);
    expect(stock.some((n) => n > 0 && n <= 5)).toBe(true);
    expect(stock.some((n) => n > 5)).toBe(true);
  });

  it('gives every product a distinct featured rank', () => {
    const ranks = CATALOG.map((product) => product.rank).sort((a, b) => a - b);
    expect(ranks).toEqual(CATALOG.map((_, i) => i));
  });

  it('prints single cards from the set’s types, numbered by rarity', () => {
    for (const set of SETS) {
      const singles = CATALOG.filter((product) => product.kind === 'single' && product.set === set.code);
      expect(singles.length).toBeGreaterThan(0);
      for (const card of singles) {
        expect(RARITIES).toContain(card.rarity);
        const { types } = getPokemon(card.pokemonId);
        expect(types.some((type) => set.types.includes(type)), card.sku).toBe(true);
        if (card.rarity === 'secretRare') expect(card.number).toBeGreaterThan(set.size);
        else expect(card.number).toBeLessThanOrEqual(set.size);
      }
      const numbers = singles.map((card) => card.number);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    }
  });

  it('prices rarer cards higher', () => {
    const cheapest = (rarity) => Math.min(...CATALOG.filter((p) => p.rarity === rarity).map((p) => p.price));
    const dearest = (rarity) => Math.max(...CATALOG.filter((p) => p.rarity === rarity).map((p) => p.price));
    expect(dearest('common')).toBeLessThan(cheapest('ultraRare'));
    expect(dearest('holoRare')).toBeLessThan(cheapest('secretRare'));
  });

  it('sells sealed product for every set', () => {
    for (const set of SETS) {
      const sealed = CATALOG.filter((product) => product.category === 'sealed' && product.set === set.code);
      expect(sealed.map((product) => product.kind).sort()).toEqual([
        'boosterBox',
        'boosterBundle',
        'boosterPack',
        'trainerBox',
      ]);
      expect(sealed.every((product) => product.pokemonId === set.mascot)).toBe(true);
    }
  });

  it('is the same on every load', () => {
    expect(getProduct('PDV-SLD-EMT-BP')).toMatchObject({ kind: 'boosterPack', price: 499, pokemonId: 6 });
    expect(CATALOG).toHaveLength(199);
  });

  it('looks products and sets up by code', () => {
    const [first] = CATALOG;
    expect(getProduct(first.sku)).toBe(first);
    expect(getProduct('PDV-NOPE')).toBeUndefined();
    expect(getSet('SHB').name).toBe('Shadow Bloom');
    expect(getSet('XXX')).toBeUndefined();
  });

  it('is read-only', () => {
    expect(Object.isFrozen(CATALOG)).toBe(true);
    expect(Object.isFrozen(CATALOG[0])).toBe(true);
  });
});

describe('formatPrice', () => {
  it('shows cents as US dollars in the given locale', () => {
    expect(formatPrice(499)).toBe('$4.99');
    expect(formatPrice(14999)).toBe('$149.99');
    expect(formatPrice(5)).toBe('$0.05');
    expect(formatPrice(14999, 'de')).toBe('149,99\u00a0$');
  });
});
