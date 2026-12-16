const $ = id => document.getElementById(id);
const charts = {
  disc:'Poincaré disc', uhp:'Upper half-plane', klein:'Klein disc',
  plane:'Flat plane or strip', proj:'Projective disc · flat', riemann:'Riemann sphere',
  ring:'Conformal ring', globe:'3D globe',
  stereo:'Stereographic', peirce:'Peirce quincuncial', projdisc:'Projective disc · sphere',
  lambert:'Equal-area disc'
};
const modes = {
  vertical:['top', 'bottom', 'Top', 'Bottom'],
  radial:['inner', 'outer', 'Inner', 'Outer'],
  tail:['p50', 'p95', 'Median', 'p95']
};
const fmt = n => n.toFixed(n < 0.1 ? 3 : 2);
const base = 'https://yaroslavvb.github.io/orbiflow/#';
const link = r => base + new URLSearchParams({k:r.sig, chart:r.chart, print:'jets', tab:'pattern', z:r.zoom});
const params = new URLSearchParams(location.hash.slice(1));
const signatures = [...new Set(profiles.laptop.rows.map(r => r.sig))].sort((a,b) => a.localeCompare(b, 'en', {numeric:true}));
const strips = new Set(profiles.laptop.rows.filter(r => r.chart === 'ring').map(r => r.sig));
function name(r) {
  return r.chart === 'plane' && r.sig ? (strips.has(r.sig) ? 'Flat strip' : 'Flat plane') : charts[r.chart];
}
for (const s of signatures) $('sig').add(new Option(s,s));
for (const r of profiles.laptop.skipped) $('sig').add(new Option(r.sig + ' · unavailable',r.sig));
for (const [id,title] of Object.entries(charts)) $('chart').add(new Option(title,id));
const fields = ['device','sig','chart','order'];
for (const id of fields) if ([...$(id).options].some(o => o.value === params.get(id))) $(id).value = params.get(id);
const limit = 24;
let mode = Object.hasOwn(modes, params.get('mode')) ? params.get('mode') : 'vertical';
let page = Math.max(0, Number.parseInt(params.get('page'),10) - 1 || 0);

function overview(data, sig, chart) {
  const kind = data.rows.find(r => r.chart === chart)?.kind || 'H';
  const all = data.summary.filter(summary => data.rows.some(r => r.chart === summary.chart && r.kind === kind));
  const selected = sig && data.rows.filter(r => r.sig === sig);
  const specific = selected?.length > 0;
  const group = specific ? selected : all;
  const ref = group.find(r => r.chart === chart) || group.find(r => r.chart === 'uhp') || group[0];
  const compare = [ref, ...group.filter(r => r !== ref)];
  const [key1,key2,label1,label2] = modes[mode];
  const a = ref[key1], b = ref[key2];
  const ratio = Math.max(a,b) / Math.min(a,b);
  const larger = a > b ? label1 : label2, smaller = a > b ? label2 : label1;
  $('context').textContent = name(ref) + ' · ' + (specific ? sig : ref.count + ' orbifolds');
  $('focusTitle').textContent = ratio < 1.005 ? 'Equal spacing' : ratio.toFixed(ratio < 2 ? 2 : 1) + '× the spacing';
  $('insight').textContent = larger + ' measures ' + fmt(Math.max(a,b)) + ' CSS pixels per sample, compared with ' + fmt(Math.min(a,b)) + ' for ' + smaller.toLowerCase() + '.';
  $('clear').textContent = 'View the catalog ↓';
  $('scope').textContent = specific
    ? 'The bars compare the available charts for ' + sig + ' at zoom 1×.'
    : kind === 'H' ? 'The bars compare medians across the same 86 hyperbolic orbifolds. Choose a signature to see its own charts.'
    : 'For each chart the bars show the medians across compatible orbifolds. The groups differ in size and membership.';
  $('first').textContent = label1; $('second').textContent = label2;
  for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',button.dataset.mode === mode);
  const max = Math.max(...compare.map(r => Math.max(r[key1],r[key2])));
  $('bars').replaceChildren(...compare.map(r => {
    const row = document.createElement('div');
    row.className = 'rowbar';
    const label = document.createElement('span');
    label.textContent = name(r) + (!specific && kind !== 'H' ? ' (' + r.count + ')' : '');
    const pair = document.createElement('div');
    pair.className = 'pair';
    for (const key of [key1,key2]) {
      const m = document.createElement('div');
      m.className = 'measure';
      m.setAttribute('aria-label', (key === key1 ? label1 : label2) + ' ' + fmt(r[key]));
      m.innerHTML = '<div class="track"><i style="width:' + (100 * r[key] / max) + '%"></i></div>' + fmt(r[key]);
      pair.append(m);
    }
    row.append(label,pair);
    return row;
  }));
}

const labels = [...document.querySelectorAll('th')].map(el => el.textContent);
function renderRow(r) {
  const tr = document.createElement('tr');
  const choice = document.createElement('button'), open = document.createElement('a');
  choice.textContent = r.sig;
  choice.title = 'Compare all charts for ' + r.sig;
  choice.onclick = () => {
    $('sig').value = r.sig; $('chart').value = ''; page = 0; draw();
    $('device').focus({preventScroll:true});
    window.scrollTo(0,0);
  };
  open.href = link(r);
  open.textContent = name(r) + ' ↗';
  open.target = '_blank'; open.rel = 'noopener';
  open.setAttribute('aria-label','Open ' + r.sig + ' in ' + name(r) + ' in Orbiflow');
  const values = [choice,open,...['p50','p95','top','bottom','inner','outer'].map(k => fmt(r[k])),
    fmt(r.spread) + '×',r.dyeFaceRes ? r.dyeFaceRes + ' / face' : String(r.dyeRes),String(r.n)];
  values.forEach((value,i) => {
    const cell = tr.insertCell();
    cell.dataset.label = labels[i];
    cell.append(value);
  });
  return tr;
}

function draw() {
  const data = profiles[$('device').value], {dpr,renderDpr} = data.viewport;
  const sig = $('sig').value, chart = $('chart').value, order = $('order').value;
  $('totals').textContent = (signatures.length + data.skipped.length) + ' signatures · ' +
    data.summary.length + ' charts · ' + data.rows.length + ' measured views per profile';
  $('resolution').textContent = 'DPR ' + dpr + ' · Render scale ' + renderDpr + '×';
  overview(data,sig,chart);
  const rows = data.rows.filter(r => (!sig || sig === r.sig) && (!chart || chart === r.chart));
  rows.sort((a,b) => (order === 'sig' ? 0 : b[order] - a[order]) || a.sig.localeCompare(b.sig,'en',{numeric:true}));
  const pages = Math.ceil(rows.length / limit);
  page = Math.max(0,Math.min(page,pages-1));
  const start = page * limit, end = Math.min(start + limit, rows.length);
  $('result').textContent = rows.length ? (start + 1) + '–' + end + ' of ' + rows.length + (rows.length === 1 ? ' view' : ' views')
    : data.skipped.some(r => r.sig === sig) ? sig + ' has no Jets domain in this snapshot.' : 'No matching chart. Try another chart or reset the filters.';
  $('table').hidden = !rows.length;
  $('rows').replaceChildren(...rows.slice(start,end).map(renderRow));
  $('page').textContent = (page + 1) + ' / ' + pages;
  $('page').parentElement.hidden = pages < 2;
  $('prev').disabled = page === 0; $('next').disabled = page >= pages-1;
  $('skipped').textContent = 'No Jets domain for ' + data.skipped.map(s => s.sig).join(' or ') + '. These signatures are excluded from the ' + data.rows.length + ' measured views.';
  const state = new URLSearchParams();
  for (const id of fields) if ($(id).selectedIndex) state.set(id,$(id).value);
  if (mode !== 'vertical') state.set('mode',mode);
  if (page) state.set('page',page+1);
  if (location.protocol !== 'file:') history.replaceState(null,'',location.pathname + location.search + (state.size ? '#' + state : ''));
}

for (const id of fields) $(id).onchange = () => { page = 0; draw(); };
for (const button of document.querySelectorAll('[data-mode]')) button.onclick = () => { mode = button.dataset.mode; draw(); };
$('reset').onclick = () => { for (const id of ['sig','chart','order']) $(id).selectedIndex = 0; page = 0; draw(); };
$('prev').onclick = () => { page--; draw(); $('catalog').scrollIntoView(); };
$('next').onclick = () => { page++; draw(); $('catalog').scrollIntoView(); };
$('clear').onclick = event => { event.preventDefault(); $('catalog').scrollIntoView(); };
$('export').onclick = () => {
  const device = $('device').value, a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(profiles[device],null,2)],{type:'application/json'}));
  a.download = 'orbiflow-sharpness-' + device + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
draw();
