// contact-sheet.mjs — what tools/contact-sheet.mjs works out apart from the browser: the views of a sheet, the
// name of a still's file, and the sheet's page.

/**
 * The views of a sheet when none is named: every print the page lists on its first surface, and that surface's
 * 3D tab. `first` is the page's own state at its first view ({ address, print, prints, listed }).
 */
export function viewsOf(first) {
  const k = (/(?:^|[#&])k=([^&]*)/.exec(String(first.address || '')) || [])[1] || '';
  const where = k ? `k=${k}&` : '';
  const prints = Array.isArray(first.listed) && first.listed.length ? first.listed : (first.prints || []);
  const views = prints.map((print) => ({ hash: `${where}print=${print}`, label: print, print }));
  views.push({ hash: `${where}print=${first.print || prints[0] || ''}&tab=surface`, label: 'surface tab' });
  return views;
}

/**
 * A still's file under the sheet's folder: <device>/<theme>/<view>.jpg, in letters a file system takes. Where a name is
 * too long for that, or loses a letter of a signature to it, it ends in a mark made of the whole of it: three zooms of one
 * long view left one still, the last.
 */
export function fileOf(device, theme, label) {
  const said = String(label), whole = said.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, ''), safe = whole.slice(0, 80) || 'view';
  let mark = 5381;
  for (const c of said) mark = (mark * 33 + c.codePointAt(0)) >>> 0;
  return `${device}/${theme}/${safe}${safe === whole && /^[\w. =&-]*$/.test(said) ? '' : `-${mark.toString(36)}`}.jpg`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The sheet: for each theme a table, a row to a view and a column to a device. */
export function sheetHtml({ cells, devices, themes, views, build, source, at }) {
  const by = new Map(cells.map((c) => [`${c.device}|${c.theme}|${c.view}`, c]));
  const faults = cells.filter((c) => !c.ok);
  const when = at instanceof Date ? at.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '';
  const head = `<tr><th></th>${devices.map((d) => `<th>${esc(d.name)}<br><small>${d.viewport.width}×${d.viewport.height} at ${d.dpr}×</small></th>`).join('')}</tr>`;
  const tables = themes.map((theme) => {
    const rows = views.map((v) => `<tr><th>${esc(v.label)}</th>${devices.map((d) => {
      const c = by.get(`${d.id}|${theme}|${v.label}`);
      if (!c) return '<td></td>';
      const img = c.file ? `<a href="${esc(c.file)}"><img loading="lazy" src="${esc(c.file)}" alt="${esc(`${v.label} on ${d.name}, ${theme}`)}" style="aspect-ratio:${d.viewport.width}/${d.viewport.height}"></a>` : '';
      const notes = c.notes.length ? `<p class="${c.ok ? 'note' : 'fault'}">${esc(c.notes.join('; '))}</p>` : '';
      return `<td>${img}${notes}</td>`;
    }).join('')}</tr>`).join('\n');
    return `<h2>${theme === 'dark' ? 'Dark' : 'Light'}</h2>\n<div class="wide"><table>${head}\n${rows}</table></div>`;
  }).join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orbiflow: contact sheet${build ? `, build ${esc(build)}` : ''}</title>
<style>
  :root { color-scheme: light dark; --ink: #1a1a1f; --muted: #52514a; --line: #d9d9de; --bad: #b3261e; }
  @media (prefers-color-scheme: dark) { :root { --ink: #ececf0; --muted: #b9b9c2; --line: #3a3a42; --bad: #ff8a80; } }
  body { margin: 0; padding: 16px clamp(12px, 3vw, 28px) 48px; font: 16px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; color: var(--ink); }
  h1 { font-size: 1.35rem; margin: 0 0 4px; } h2 { font-size: 1.05rem; margin: 28px 0 8px; }
  p.lede { margin: 0 0 6px; color: var(--muted); max-width: 70ch; }
  .wide { overflow-x: auto; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid var(--line); padding: 6px; vertical-align: top; text-align: left; font-weight: 600; font-size: .85rem; }
  th small { font-weight: 400; color: var(--muted); }
  td { min-width: 150px; }
  td img { display: block; width: 100%; max-width: 260px; height: auto; background: #8884; }
  p.note, p.fault { margin: 4px 0 0; font-weight: 400; font-size: .8rem; max-width: 260px; color: var(--muted); }
  p.fault { color: var(--bad); font-weight: 600; }
</style></head><body>
<h1>Orbiflow at his screens${build ? `: build ${esc(build)}` : ''}</h1>
<p class="lede">${cells.length} stills of ${esc(source)}${when ? `, made ${esc(when)}` : ''}, in Chromium at each device's size and ratio. A still opens at full size. ${faults.length ? `<strong style="color:var(--bad)">${faults.length} with a fault a machine can name</strong> (the page runs off the side, logged an error, or gave no still).` : 'No still runs off the side of its screen, and the page logged no error.'}</p>
<p class="lede">Not his devices: an iPad draws with WebKit and a phone with its own GPU. The picture is judged by eye.</p>
${tables}
</body></html>
`;
}
