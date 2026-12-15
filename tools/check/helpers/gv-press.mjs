

/** A press that brings Zip it up through the page's own keys. One key carries Unfold and Zip it up since his note of
 *  Mon 14 Dec 2026, 10:00 ("it should be merged into a single icon"): where that key is the zipper (Zip it up is the
 *  view chosen, or the surface has no unfolding) it is pressed; where it is Unfold's sheet, the sheet is pressed and
 *  then the switch at the end of Unfold's strip. `how`: 'click' or 'tap'. The view chosen is Zip it up afterwards, and
 *  the address says so (gk=zip). */
export const gvPressZip = async (pg, how = 'click') => {
  const kind = await pg.evaluate(() => document.getElementById('unf-open').dataset.kind);
  await pg[how]('#unf-open');
  if (kind === 'zip') return;
  await pg.waitForFunction(() => { const u = window.orbiflow.unfold.state(); return u.open && u.drawn; });
  await pg[how]('#unf-kind');
};
