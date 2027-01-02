import catalog from './filmCatalog.json'

// Presentation metadata only. Never change IDs, routes, API results or booking data.
// A demo slot is NOT resolved as a real movie until the local database title is changed.
const byTitle = new Map(catalog.map((film) => [film.title.toLocaleLowerCase(), film]))
export function getFilmInfo(movie) {
  return typeof movie?.title === 'string' ? byTitle.get(movie.title.trim().toLocaleLowerCase()) : undefined
}
