import { useSyncExternalStore } from 'react';

// Which page is showing: the Pokédex or the shop. It lives in the URL hash
// (#shop), so links work without JavaScript, the back button switches back,
// and a shop link can be shared. The prerendered page is the Pokédex, so
// that's the server snapshot.

export const viewOf = (hash) => (hash === '#shop' ? 'shop' : 'pokedex');

export const viewHref = (view) => `#${view}`;

function subscribe(listener) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

export function useView() {
  return useSyncExternalStore(
    subscribe,
    () => viewOf(window.location.hash),
    () => 'pokedex'
  );
}
