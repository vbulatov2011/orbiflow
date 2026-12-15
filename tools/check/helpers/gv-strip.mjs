

/** The strip: one row at the foot of the box, the same in both views: the key that plays, the rail, and at its right end
 *  the switch to the other view; Unfold's has its small question mark before the switch. (One order in both since the
 *  survey of the live page, Sat 12 Dec 2026, item 6; the question mark at the right since his note of that day, 17:23:
 *  "the question mark location is not consistent ... Make it always on the right".) Since his notes of Mon 14 Dec 2026,
 *  10:00 and 15:12, one key at the lower right carries both views ("merged into a single icon"), the zipper's strip has
 *  no key back and no question mark ("the question mark in the zip surface can be removed ... I don't need the reverse
 *  play button, just the forward"), and both strips start at the box's edge, where the zipper's own key stood. */
export const gvStrip = (g) => {
  // (Unfold's strip since his note of Mon 7 Dec 2026, 10:46: its keys at the left, then the rail, and no key back;
  //  the Unfold key stands right of either strip since his note of 11:40)
  const s = g.stage, n = g.nav, row = [g.next, g.rail, ...(g.help ? [g.help] : []), ...(g.swap ? [g.swap] : [])];
  return n.left >= s.left - 0.5 && n.right <= s.right + 0.5 && n.bottom <= s.bottom + 0.5 && s.bottom - n.bottom < 14 && Math.abs(n.h - 36) < 1.5
    && row.every((b, i) => (i === 0 || row[i - 1].right <= b.left + 1) && Math.abs(b.top - n.top) < 1.5 && Math.abs(b.h - 36) < 1.5)
    && [g.next, g.help, g.swap].every((b) => !b || Math.abs(b.w - 36) < 1.5) && g.rail.w >= 60
    && (!g.key || (n.right <= g.key.left + 1 && Math.abs(g.key.top - n.top) < 1.5 && Math.abs(g.key.h - 36) < 1.5 && s.right - g.key.right < 12))
    && n.left - s.left >= 0 && n.left - s.left < 14;
};
