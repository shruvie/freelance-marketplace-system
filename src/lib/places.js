// Place search for the location field, using Photon (https://photon.komoot.io):
// free, no API key, built for search-as-you-type, English names via lang=en.
const PHOTON_URL = 'https://photon.komoot.io/api/';
const TYPE_RANK = { city: 0, county: 1, state: 2 };

/**
 * Search cities and districts. With countryCode (e.g. "IN") only places in that
 * country are returned. Resolves to [{ place_id, name, display_name, country, countryCode }].
 */
export async function searchPlaces(query, { countryCode, signal } = {}) {
  const q = (query || '').trim();
  if (q.length < 2) return [];

  const params = new URLSearchParams({ q, lang: 'en', limit: countryCode ? '20' : '8' });
  ['city', 'county', 'state'].forEach(layer => params.append('layer', layer));

  const res = await fetch(`${PHOTON_URL}?${params.toString()}`, { signal });
  if (!res.ok) return [];
  const data = await res.json();

  const seen = new Set();
  return (data.features || [])
    .map(f => f.properties || {})
    .filter(p => p.name && (!countryCode || p.countrycode === countryCode))
    .sort((a, b) => (TYPE_RANK[a.type] ?? 3) - (TYPE_RANK[b.type] ?? 3))
    .map(p => {
      const parts = [p.name, p.state, p.country].filter((v, i, arr) => v && arr.indexOf(v) === i);
      return {
        place_id: `${p.osm_type || ''}${p.osm_id || parts.join('|')}`,
        name: p.name,
        display_name: parts.join(', '),
        country: p.country || '',
        countryCode: p.countrycode || '',
      };
    })
    .filter(p => (seen.has(p.display_name) ? false : seen.add(p.display_name)))
    .slice(0, 6);
}
