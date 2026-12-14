

/** The strip: one row at the foot of the box: the key on, the rail, the question mark; Zip's has a key back before them.
 *  (One order in both since the survey of the live page, Sat 12 Dec 2026, item 6; and the question mark at the right of
 *  both since his note of that day, 17:23: "the question mark location is not consistent ... Make it always on the right".) The
 *  zipper's strip stands right of the zipper's key and is as high; Unfold's starts at the box's edge, where that key
 *  stood: while the scroll is open the zipper's key is away (his note of Tue 8 Dec 2026, 14:29). */
export const gvStrip = (g) => {
  // (Unfold's strip since his note of Mon 7 Dec 2026, 10:46: its keys at the left, then the rail, and no key back;
  //  the Unfold key stands right of either strip since his note of 11:40)
  const s = g.stage, n = g.nav, row = [...(g.back ? [g.back] : []), g.next, g.rail, g.help];
  return n.left >= s.left - 0.5 && n.right <= s.right + 0.5 && n.bottom <= s.bottom + 0.5 && s.bottom - n.bottom < 14 && Math.abs(n.h - 36) < 1.5
    && row.every((b, i) => (i === 0 || row[i - 1].right <= b.left + 1) && Math.abs(b.top - n.top) < 1.5 && Math.abs(b.h - 36) < 1.5)
    && [g.back, g.next, g.help].every((b) => !b || Math.abs(b.w - 36) < 1.5) && g.rail.w >= 60
    && (!g.unfKey || (n.right <= g.unfKey.left + 1 && Math.abs(g.unfKey.top - n.top) < 1.5 && Math.abs(g.unfKey.h - 36) < 1.5 && s.right - g.unfKey.right < 12))
    && (g.zipAway ? !g.back && n.left - s.left >= 0 && n.left - s.left < 14 : g.zipKey.right <= n.left + 1 && Math.abs(g.zipKey.top - n.top) < 1.5 && Math.abs(g.zipKey.h - 36) < 1.5);
};
