import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useView, viewHref, viewOf } from './view.js';

const goTo = (hash) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

afterEach(() => {
  window.location.hash = '';
});

describe('view', () => {
  it('reads the page from the URL hash, defaulting to the Pokédex', () => {
    expect(viewOf('#shop')).toBe('shop');
    expect(viewOf('#pokedex')).toBe('pokedex');
    expect(viewOf('')).toBe('pokedex');
    expect(viewOf('#anything')).toBe('pokedex');
    expect(viewHref('shop')).toBe('#shop');
  });

  it('follows hash changes', () => {
    const { result } = renderHook(() => useView());
    expect(result.current).toBe('pokedex');
    goTo('#shop');
    expect(result.current).toBe('shop');
    goTo('#pokedex');
    expect(result.current).toBe('pokedex');
  });
});
