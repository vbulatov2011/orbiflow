// views-note.js — Chart/view registry for the pattern view selector popover (clean labels only, no descriptions).

export const SAYS_MOST = 0;

/** Supported views per surface family; descriptions are intentionally empty (label-only selector). */
export const VIEW_SAYS = {
  H: {
    disc: '',
    uhp: '',
    klein: '',
  },
  S_centro: {
    globe: '',
    stereo: '',
    peirce: '',
    projdisc: '',
  },
  S_noncentro: {
    globe: '',
    stereo: '',
    peirce: '',
    lambert: '',
  },
  wallpaper: {
    plane: '',
    proj: '',
    riemann: '',
  },
  frieze: {
    ring: '',
    plane: '',
  },
  rosette: {
    plane: '',
    logpolar: '',
    riemann: '',
  },
};

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

/** The family a surface's views go by: 'H', 'S_centro' / 'S_noncentro', or the flat kind ('wallpaper', 'frieze',
 *  'rosette'); null where the page shows no pattern (a bad orbifold). kind: the model's kind; sub: the subtype, as
 *  euclidSubtype or sphereSubtype says. */
export const viewFamily = (kind, sub = null) => (
  kind === 'H' ? 'H'
    : kind === 'S' ? (sub === 'centro' ? 'S_centro' : 'S_noncentro')
    : kind === 'E' ? (sub || 'wallpaper')
    : null
);

/**
 * The selector's rows for a surface: [{ id, name, says, now }] in the key's order.
 *   family   as viewFamily gives it
 *   ids      the surface's views, in the order the key goes through them
 *   nameOf   id -> the view's name, as the key says it
 *   now      the view in front
 */
export function viewRows(family, ids, nameOf, now) {
  const known = VIEW_SAYS[family] || {};
  return ids
    .filter((id) => Object.prototype.hasOwnProperty.call(known, id))
    .map((id) => ({ id, name: nameOf(id), says: '', now: id === now }));
}

/** Accessible group heading: how many views the pattern has on this surface. */
export const viewsHead = (n) => `${COUNT[n] || String(n)} ${n === 1 ? 'view' : 'views'} of the pattern`;
