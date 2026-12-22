// In-memory "last seen" page data, kept across client-side navigations.
//
// Pages unmount on every route change, so their useState data is lost and
// they used to show a full skeleton until the network answered again. Pages
// now seed their state from the snapshot stored here, render immediately,
// and still refetch in the background (stale-while-revalidate), so the data
// is never older than one request.
//
// - Lives only in this browser tab's JS memory (cleared on hard reload).
// - Bound to the current access token: a different/absent token empties it,
//   so one user's data is never shown to another.
// - Empty during SSR and hydration (only written from effects), so reading it
//   in a useState initializer cannot cause a hydration mismatch.

const store = new Map();
let owner = null;

function currentOwner() {
  if (typeof window === 'undefined') return null;
  try {
    const token = localStorage.getItem('token');
    return token ? token.slice(-24) : null;
  } catch (_) {
    return null;
  }
}

function syncOwner() {
  const o = currentOwner();
  if (o !== owner) {
    store.clear();
    owner = o;
  }
  return o;
}

export function readPageCache(key) {
  if (!syncOwner()) return undefined;
  return store.get(key);
}

export function writePageCache(key, data) {
  if (!syncOwner()) return;
  store.set(key, data);
}

export function clearPageCache() {
  store.clear();
  owner = null;
}
