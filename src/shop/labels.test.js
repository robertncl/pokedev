import { describe, expect, it } from 'vitest';
import { formatName } from '../constants.js';
import { getPokemon } from '../data.js';
import { getCatalog, getProduct } from './catalog.js';
import en from '../i18n/messages/en.js';
import { cardDetail, productName } from './labels.js';

const CATALOG = getCatalog();

// A stand-in for useI18n() in English.
const i18n = {
  t: (key, vars = {}) => en[key].replace(/\{(\w+)\}/g, (_, name) => vars[name]),
  pokemonName: (pokemon) => formatName(pokemon.name),
};

describe('productName', () => {
  it('names single cards after their Pokémon', () => {
    const card = CATALOG.find((p) => p.kind === 'single');
    expect(productName(card, i18n)).toBe(formatName(getPokemon(card.pokemonId).name));
  });

  it('names sealed product after its set', () => {
    expect(productName(getProduct('PDV-SLD-EMT-BP'), i18n)).toBe('Ember Tides Booster Pack');
    expect(productName(getProduct('PDV-SLD-CLR-BX'), i18n)).toBe('Celestial Rift Booster Box');
  });

  it('names merchandise after its Pokémon and kind', () => {
    const plush = CATALOG.find((p) => p.kind === 'plush');
    expect(productName(plush, i18n)).toBe(`${formatName(getPokemon(plush.pokemonId).name)} Plush`);
  });

  it('has a name for every product', () => {
    for (const product of CATALOG) expect(productName(product, i18n), product.sku).not.toMatch(/[{}]|undefined/);
  });
});

describe('cardDetail', () => {
  it('gives a single card’s set, number and rarity', () => {
    const card = CATALOG.find((p) => p.kind === 'single' && p.rarity === 'secretRare' && p.set === 'EMT');
    expect(cardDetail(card, i18n)).toBe('Ember Tides · 187/186 · Secret Rare');
  });

  it('is null for everything else', () => {
    expect(cardDetail(getProduct('PDV-SLD-EMT-BP'), i18n)).toBeNull();
  });
});
