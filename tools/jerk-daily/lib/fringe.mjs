// Luminance in the rendered scene before bloom. A bright ridge can be
// intentional. Keep the observation separate from any diagnosis.
export const FRINGE_CONTRAST = 8;
export const FRINGE_PATCH_LIMIT = 2;

export function readFringe(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { patches, ridges, peak } = raw;
  if (!Number.isSafeInteger(patches) || patches < 9 || patches % 9 || patches > 1e6 ||
      !Number.isSafeInteger(ridges) || ridges < 0 || ridges > patches ||
      !Number.isInteger(peak) || peak < 0 || peak > 255 || (ridges && peak < FRINGE_CONTRAST)) return null;
  return { patches, ridges, peak };
}

export function describeFringe(raw) {
  const f = readFringe(raw);
  if (!f) return '';
  return `Bright two-pixel ridges before bloom · ${f.ridges}/${f.patches} patches · peak contrast ${f.peak}/255`;
}
