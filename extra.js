/* Grafiki, wyszukiwarka ćwiczeń, rekordy, kalkulator i trener-żółw. */
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const groupOf = name => LIB.get(ALIASES[name] || name)?.group;

/* ---------- sylwetka z zaznaczonymi mięśniami ---------- */
function figure(levels, cls='fig') {
  const f = g => { const v = levels[g] || levels.cale || 0; return v ? `style="fill:var(--lift);opacity:${0.45+0.55*Math.min(1,v)}"` : ''; };
  return `<svg class="${cls}" viewBox="0 0 60 100" aria-hidden="true">
  <circle cx="30" cy="9" r="8"/>
  <path ${f('barki')} d="M13 23q2-6 9-5l1 9-10 4zM47 23q-2-6-9-5l-1 9 10 4z"/>
  <path ${f('klatka')} d="M23 20h6.5v13q-8 1-8-5zM37 20h-6.5v13q8 1 8-5z"/>
  <path ${f('plecy')} d="M21 31l3 4v14l-3-3zM39 31l-3 4v14l3-3z"/>
  <path ${f('brzuch')} d="M25 35h10v16H25z"/>
  <path ${f('biceps')} d="M12 32l8-3-2 14-7 1z"/><path ${f('triceps')} d="M48 32l-8-3 2 14 7 1z"/>
  <path ${f('przedramie')} d="M11 46l7-1-4 17-5-1zM49 46l-7-1 4 17 5-1z"/>
  <path ${f('nogi')} d="M22 53h16l1 8-3 16h-5l-1-15-1 15h-5l-3-16zM24 79h5l-1 19h-4zM36 79h-5l1 19h4z"/>
  ${levels.kardio ? '<path style="fill:var(--run)" d="M30 30c-9-6-7-13-3-13 2 0 3 2 3 2s1-2 3-2c4 0 6 7-3 13z"/>' : ''}</svg>`;
}
const thumb = (name, type) => { const g = groupOf(name) || (type !== 'strength' ? 'kardio' : ''); return `<span class="thumb">${figure(g ? {[g]:1} : {})}</span>`; };

function muscleMap(workouts) {
  const count = {};
  for (const w of workouts) for (const e of w.exercises) {
    const g = groupOf(e.name) || (e.type !== 'strength' ? 'kardio' : ''); if (!g) continue;
    count[g] = (count[g]||0) + (e.type === 'strength' ? doneSets(e).length : 1);
  }
  const levels = Object.fromEntries(Object.entries(count).map(([g,n]) => [g, n/9]));
  const rows = Object.entries(count).sort((a,b)=>b[1]-a[1]);
  return `<div class="card"><h3>Mapa mięśni w tym okresie</h3><div class="row" style="align-items:flex-start;margin-top:10px">
    ${figure(levels,'fig big-fig')}<ul class="grow">${rows.length ? rows.map(([g,n])=>`<li class="item"><span>${GROUPS[g]}</span><span class="muted small">${g==='kardio'?'sesje':'serie'}: ${n}</span></li>`).join('') : '<li class="muted small">Po treningu zobaczysz tu, które partie pracowały.</li>'}</ul></div></div>`;
}

/* ---------- wyszukiwarka ćwiczeń ---------- */
const pick = {group:'', equip:'', q:'', onPick:null};
function openPicker(title, onPick) {
  Object.assign(pick, {group:'', equip:'', q:'', onPick});
  openSheet(title, `<input id="q" type="search" placeholder="Szukaj, np. przysiad, wyciąg, hantle" aria-label="Szukaj ćwiczenia">
    <div class="chips" id="groups"></div><div class="chips" id="equips"></div><ul id="results"></ul>`);
  drawPicker();
}
function drawPicker() {
  const chip = (act, v, label, on) => `<button class="chip ${on?'on':''}" data-act="${act}" data-v="${v}">${label}</button>`;
  document.getElementById('groups').innerHTML = chip('pgroup','','Wszystkie',!pick.group) + Object.entries(GROUPS).map(([k,l])=>chip('pgroup',k,l,pick.group===k)).join('');
  document.getElementById('equips').innerHTML = [['','Każdy sprzęt'],['w','Wolne ciężary'],['m','Maszyny']].map(([k,l])=>chip('pequip',k,l,pick.equip===k)).join('');
  const words = fold(pick.q).split(/\s+/).filter(Boolean);
  const search = ws => LIBRARY.filter(([n,g,eq]) => (!pick.group || g===pick.group) && (!pick.equip || eq===pick.equip) && ws.every(w => fold(n+' '+GROUPS[g]).includes(w)));
  let found = search(words);
  if (!found.length) found = search(words.map(w => w.length > 4 ? w.slice(0,-2) : w));   // polska odmiana: ławka / ławce
  const q = pick.q.trim();
  document.getElementById('results').innerHTML = `<li class="muted small">Znaleziono: ${found.length}</li>` + found.map(([n,g,eq]) =>
    `<li><button class="exbtn" data-act="picked" data-name="${esc(n)}">${thumb(n)}<span class="grow">${esc(n)}<small>${GROUPS[g]}, ${eq==='w'?'wolne ciężary':'maszyna'}</small></span></button></li>`).join('')
    + (q ? `<li class="card"><b>Własne ćwiczenie: ${esc(q)}</b><div class="row wrap" style="margin-top:8px">${[['strength','siłowe'],['treadmill','bieg / marsz'],['bike','inne kardio']].map(([t,l])=>`<button data-act="picked" data-name="${esc(q)}" data-type="${t}">Dodaj jako ${l}</button>`).join('')}</div></li>` : '');
}

/* ---------- okno od dołu ---------- */
let sheetOpener = null;
function openSheet(title, html, head='') {
  let s = document.getElementById('sheet');
  if (!s) { s = document.createElement('dialog'); s.id = 'sheet'; document.body.append(s); s.addEventListener('close', () => sheetOpener?.focus?.()); }
  if (!s.open) sheetOpener = document.activeElement;
  s.innerHTML = `<div class="sheet-head">${head}<h2 class="grow">${title}</h2><button data-act="close" aria-label="Zamknij">✕</button></div><div class="sheet-body">${html}</div>`;
  if (!s.open) s.showModal();
}
const closeSheet = () => document.getElementById('sheet')?.close();

/* ---------- rekordy ---------- */
function recordList() {
  const best = new Map();
  for (const w of data.workouts) for (const e of w.exercises) {
    if (e.type !== 'strength' || isAssisted(e.name)) continue;
    const r = best.get(e.name) || {name:e.name, kg:0, reps:0, rm:0, date:w.date, vol:0};
    for (const s of doneSets(e)) {
      const kg = num(s.kg), reps = num(s.reps);
      if (kg > r.kg || (kg === r.kg && reps > r.reps)) { r.kg = kg; r.reps = reps; r.date = w.date; }
      if (reps <= 12) r.rm = Math.max(r.rm, e1rm(s));
    }
    r.vol = Math.max(r.vol, volume(e)); best.set(e.name, r);
  }
  return [...best.values()].filter(r => r.kg).sort((a,b) => b.rm - a.rm);
}
function recordsView() {
  const list = recordList();
  return `<p class="muted small">1RM to szacowany ciężar na jedno powtórzenie, liczony z serii do 12 powtórzeń (wzór Epleya). Nie musisz sprawdzać go na sztandze.</p>
  ${list.length ? list.map(r => `<div class="card"><div class="row">${thumb(r.name)}<div class="grow"><h3>${esc(r.name)}</h3><span class="muted small">${dateText(r.date,{day:'numeric',month:'short',year:'numeric'})}</span></div></div>
    <div class="trio"><div><b>${fmt(r.kg,2)} kg</b><span>max, ${fmt(r.reps)} powt.</span></div><div><b>${r.rm?fmt(r.rm,1)+' kg':'–'}</b><span>szac. 1RM</span></div><div><b>${fmt(r.vol)} kg</b><span>objętość</span></div></div></div>`).join('')
   : '<div class="card">Zapisz trening z ciężarem, a pojawią się tu Twoje rekordy.</div>'}
  `;
}

/* ---------- kalkulator 1RM i talerzy ---------- */
const calc = {kg:'40', reps:'8', target:'60', bar:'20'};
function plates(target, bar) {
  let side = (target - bar)/2; const out = [];
  for (const p of [25,20,15,10,5,2.5,1.25]) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return {out, rest:side};
}
function calcOutput() {
  const rm = num(calc.reps) <= 12 && num(calc.reps) ? e1rm(calc) : 0, t = num(calc.target), bar = num(calc.bar), p = plates(t, bar);
  return {
    rm: rm ? `<p>Szacowany 1RM: <b class="huge">${fmt(rm,1)} kg</b></p><ul>${[90,80,70,60,50].map(x=>`<li class="item"><span>${x}% 1RM</span><b>${fmt(Math.round(rm*x/100/2.5)*2.5,1)} kg</b></li>`).join('')}</ul>` : '<p class="muted">Wpisz ciężar i od 1 do 12 powtórzeń.</p>',
    plates: t < bar ? '<p class="muted">Ciężar docelowy musi być co najmniej równy wadze gryfu.</p>' : `<p>Na każdą stronę: <b>${p.out.length ? p.out.map(x=>fmt(x,2)).join(' + ')+' kg' : 'nic, sam gryf'}</b></p>${p.rest>0.01?`<p class="muted small">Brakuje ${fmt(p.rest*2,2)} kg do celu przy typowych talerzach.</p>`:''}`
  };
}
function calcView() {
  const o = calcOutput(), f = (k,l) => `<label>${l}<input inputmode="decimal" data-calc="${k}" value="${esc(calc[k])}"></label>`;
  return `<div class="card"><h3>Kalkulator 1RM</h3><div class="fields">${f('kg','Ciężar (kg)')}${f('reps','Powtórzenia')}</div><div id="out-rm">${o.rm}</div></div>
    <div class="card"><h3>Jakie talerze założyć?</h3><div class="fields">${f('target','Cały ciężar (kg)')}${f('bar','Gryf (kg)')}</div><div id="out-plates">${o.plates}</div></div>
    <p class="muted small" style="margin-top:10px">Duże ciężary podnoś tylko z asekuracją i po opanowaniu techniki.</p>`;
}

/* ---------- żółw Tosiek ---------- */
const TURTLE = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <g fill="#7fd069" stroke="#1f4d2b" stroke-width="2.5"><ellipse cx="22" cy="72" rx="10" ry="8"/><ellipse cx="78" cy="72" rx="10" ry="8"/><ellipse cx="35" cy="89" rx="11" ry="7"/><ellipse cx="65" cy="89" rx="11" ry="7"/></g>
  <ellipse cx="50" cy="68" rx="31" ry="24" fill="#b5793a" stroke="#1f4d2b" stroke-width="2.5"/>
  <ellipse cx="50" cy="72" rx="19" ry="17" fill="#f3dc96" stroke="#1f4d2b" stroke-width="2"/><path d="M34 70h32M50 56v32" stroke="#c9ab5f" stroke-width="2" fill="none"/>
  <circle cx="50" cy="34" r="26" fill="#8edb76" stroke="#1f4d2b" stroke-width="2.5"/>
  <path d="M26 24q24-11 48 0l-1 8q-23-9-46 0z" fill="#ff4f6d" stroke="#1f4d2b" stroke-width="2"/><path d="M30 25q20-7 40 0" stroke="#fff" stroke-width="2" fill="none"/>
  <circle cx="40" cy="38" r="4.5" fill="#17301d"/><circle cx="60" cy="38" r="4.5" fill="#17301d"/><circle cx="41.5" cy="36.5" r="1.5" fill="#fff"/><circle cx="61.5" cy="36.5" r="1.5" fill="#fff"/>
  <path d="M41 48q9 8 18 0" stroke="#17301d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <circle cx="32" cy="46" r="4" fill="#ff9d9d" opacity=".7"/><circle cx="68" cy="46" r="4" fill="#ff9d9d" opacity=".7"/></svg>`;

