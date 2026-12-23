import { MAX_POKEMON } from './constants.js';

const API = 'https://pokeapi.co/api/v2';

// Dedupes concurrent requests and caches results for the session.
// Failed requests are evicted so a retry actually refetches. Only what `pick`
// returns is kept: full Pokémon responses are ~300 KB each, mostly move lists.
const cache = new Map();

function getJSON(url, pick = (data) => data) {
  if (!cache.has(url)) {
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status}): ${url}`);
        return res.json();
      })
      .then(pick);
    promise.catch(() => cache.delete(url));
    cache.set(url, promise);
  }
  return cache.get(url);
}

export const idFromUrl = (url) => Number(url.replace(/\/+$/, '').split('/').pop());

export async function fetchIndex() {
  const data = await getJSON(`${API}/pokemon?limit=${MAX_POKEMON}`);
  return data.results.map((entry) => ({ name: entry.name, id: idFromUrl(entry.url) }));
}

// The parts of a Pokémon the app shows, in the API's own shape.
function pickPokemon(data) {
  const { id, name, height, weight, base_experience, species, types, abilities, stats, sprites } = data;
  const artwork = sprites?.other?.['official-artwork'];
  return {
    id,
    name,
    height,
    weight,
    base_experience,
    species,
    types,
    abilities,
    stats,
    sprites: { other: { 'official-artwork': artwork } },
  };
}

export const fetchPokemon = (id) => getJSON(`${API}/pokemon/${id}`, pickPokemon);

export async function fetchTypeMembers(type) {
  const data = await getJSON(`${API}/type/${type}`);
  return new Set(
    data.pokemon.map((entry) => idFromUrl(entry.pokemon.url)).filter((id) => id <= MAX_POKEMON)
  );
}

// These URLs come out of API responses, so make sure they still point at the
// API before following them.
async function getLinked(url) {
  if (typeof url !== 'string' || !url.startsWith(`${API}/`)) throw new Error(`Not a PokéAPI URL: ${url}`);
  return getJSON(url);
}

export const fetchSpecies = (url) => getLinked(url);

export const fetchEvolutionChain = (url) => getLinked(url);
