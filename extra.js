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
function achievements() {
  const t = totals(data.workouts), s = streak(data.workouts), n = t.count;
  return [['Pierwszy krok','1 trening',n,1],['Rozkręcam się','10 treningów',n,10],['Stały bywalec','50 treningów',n,50],['Miesiąc w rytmie','4 tygodnie z rzędu',s,4],
    ['Pierwsza tona','1000 kg łącznie',t.volume,1000],['Ciężarówka','20 000 kg łącznie',t.volume,20000],['Na dystansie','42 km łącznie',t.km,42],['Setka','100 km łącznie',t.km,100]];
}
function recordsView() {
  const list = recordList();
  return `<p class="muted small">1RM to szacowany ciężar na jedno powtórzenie, liczony z serii do 12 powtórzeń (wzór Epleya). Nie musisz sprawdzać go na sztandze.</p>
  ${list.length ? list.map(r => `<div class="card"><div class="row">${thumb(r.name)}<div class="grow"><h3>${esc(r.name)}</h3><span class="muted small">${dateText(r.date,{day:'numeric',month:'short',year:'numeric'})}</span></div></div>
    <div class="trio"><div><b>${fmt(r.kg,2)} kg</b><span>max, ${fmt(r.reps)} powt.</span></div><div><b>${r.rm?fmt(r.rm,1)+' kg':'–'}</b><span>szac. 1RM</span></div><div><b>${fmt(r.vol)} kg</b><span>objętość</span></div></div></div>`).join('')
   : '<div class="card">Zapisz trening z ciężarem, a pojawią się tu Twoje rekordy.</div>'}
  <h2>Odznaki</h2><div class="grid">${achievements().map(([name,goal,have,need]) => `<div class="stat medal ${have>=need?'got':''}"><b>${have>=need?'🏅':'🔒'}</b><h3>${name}</h3><span>${goal}</span><div class="bar"><i style="width:${Math.min(100,have/need*100)}%"></i></div></div>`).join('')}</div>`;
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

const QUESTIONS = [
  {key:'health', q:'Najpierw zdrowie. Czy masz ból w klatce, omdlenia, chorobę serca, jesteś w ciąży albo lekarz ograniczył Ci wysiłek?', a:[['no','Nie'],['yes','Tak lub nie wiem']]},
  {key:'goal', q:'Na czym Ci najbardziej zależy?', a:[['health','Zdrowie i nawyk'],['muscle','Mięśnie'],['strength','Siła'],['cardio','Kondycja']]},
  {key:'level', q:'Ile masz doświadczenia?', a:[['new','Dopiero zaczynam'],['mid','Ćwiczę od kilku miesięcy'],['pro','Ponad 2 lata']]},
  {key:'days', q:'Ile dni w tygodniu możesz ćwiczyć?', a:[[2,'2'],[3,'3'],[4,'4'],[5,'5']]},
  {key:'time', q:'Ile czasu masz na jeden trening?', a:[[30,'30 minut'],[45,'45 minut'],[60,'60 minut']]},
  {key:'equip', q:'Jaki masz sprzęt?', a:[['all','Pełna siłownia'],['m','Wolę maszyny'],['w','Wolne ciężary'],['db','Tylko hantle']]},
  {key:'avoid', q:'Czy coś mam oszczędzać? Wybierz albo napisz własnymi słowami.', a:[['','Nic'],['kolana','Kolana'],['plecy','Plecy'],['barki','Barki']], text:true}
];

/* Dla każdego ruchu: [maszyna, wolny ciężar, hantle]. Ćwiczenia szukane po początku nazwy. */
const SLOTS = {
  squat:['Wyciskanie nóg na suwnicy (Leg Press)','Przysiad goblet','Przysiad goblet'],
  squatPro:['Przysiad na maszynie typu Hack','Przysiad ze sztangą na plecach (High','Przysiad bułgarski z hantlami'],
  hinge:['Uginanie nóg na maszynie siedząc','Martwy ciąg rumuński (RDL) ze sztangą','Martwy ciąg rumuński (RDL) z hantlami'],
  lunge:['Prostowanie nóg na maszynie siedząc','Wykroki w tył (zakroki) z hantlami','Wykroki w tył (zakroki) z hantlami'],
  glute:['Hip thrust na maszynie','Hip thrust (wypychanie','Hip thrust na jednej nodze'],
  curl:['Uginanie nóg na maszynie leżąc','Glute bridge','Hip thrust na jednej nodze'],
  chest:['Wyciskanie na klatkę na maszynie typu Chest','Wyciskanie sztangi na ławce płaskiej','Wyciskanie hantli na ławce płaskiej'],
  incline:['Wyciskanie na klatkę na maszynie skośnej w górę','Wyciskanie hantli na ławce skośnej w górę','Wyciskanie hantli na ławce skośnej w górę'],
  pull:['Ściąganie drążka wyciągu górnego szerokim','Wiosłowanie sztangą w opadzie tułowia (nachwytem)','Wiosłowanie dwoma hantlami'],
  row:['Wiosłowanie na maszynie siedząc z oparciem','Wiosłowanie jednorącz hantlem w oparciu','Wiosłowanie jednorącz hantlem w oparciu'],
  press:['Wyciskanie nad głowę na maszynie typu','Wyciskanie hantli nad głowę siedząc','Wyciskanie hantli nad głowę siedząc'],
  side:['Wznosy bokiem na maszynie','Wznosy hantli bokiem stojąc','Wznosy hantli bokiem stojąc'],
  rear:['Odwrotne rozpiętki','Wznosy hantli w leżeniu przodem','Wznosy hantli w leżeniu przodem'],
  biceps:['Uginanie przedramion z drążkiem wyciągu','Uginanie przedramion z hantlami chwytem','Uginanie przedramion z hantlami chwytem'],
  triceps:['Prostowanie przedramion na wyciągu górnym z liną','Wyciskanie francuskie hantlami','Wyciskanie francuskie hantlami'],
  core:['Pallof Press','Brzuszki z obciążeniem','Brzuszki z obciążeniem'],
  calf:['Wspięcia na palce na maszynie stojąc','Wspięcia na palce stojąc z hantlami','Wspięcia na palce stojąc z hantlami']
};
const DAYSETS = {
  full:[['squat','chest','pull','hinge','press','core'],['hinge','incline','row','squat','side','biceps'],['glute','press','pull','lunge','chest','triceps']],
  upper:[['chest','pull','press','row','triceps','biceps'],['incline','row','side','pull','rear','core']],
  lower:[['squat','hinge','lunge','calf','core','glute'],['glute','squat','curl','lunge','calf','core']]
};
const BLOCKED = {kolana:/przysiad|wykrok|step-up|wchodzenie|leg press|prostowanie (nóg|jednej)|wyciskanie nóg/i,
  plecy:/martwy|dzień dobry|w opadzie|przysiad ze sztangą|brzuszki|rosyjskie|swing/i,
  barki:/nad głowę|żołnierskie|wznosy|wzdłuż tułowia|dipy|pompki|zza karku|arnold/i};

function buildPlan(a) {
  const avoid = Object.keys(BLOCKED).filter(k => fold(String(a.avoid)+' '+(a.note||'')).includes(fold(k).slice(0,4))
    || (k==='plecy' && /kregoslup|ledzw/.test(fold(a.note||''))) || (k==='barki' && /rami/.test(fold(a.note||''))) || (k==='kolana' && /kolan/.test(fold(a.note||''))));
  const young = user.birthYear && new Date().getFullYear() - user.birthYear < 18;
  const col = a.equip === 'm' ? 0 : a.equip === 'w' ? 1 : a.equip === 'db' ? 2 : a.level === 'new' ? 0 : 1;
  const count = a.time <= 30 ? 3 : a.time <= 45 ? 4 : 6;
  let [sets, reps] = {health:[2,12], muscle:[3,10], strength:[4,6], cardio:[2,15]}[a.goal];
  if (a.level === 'new') sets = Math.min(sets, 3);
  if (a.level === 'new' || young) reps = Math.max(reps, 8);
  const find = prefix => LIBRARY.find(x => x[0].startsWith(prefix))?.[0];
  const strengthDay = (slots) => {
    const items = [];
    for (let slot of slots) {
      if (slot === 'squat' && a.level === 'pro') slot = 'squatPro';
      const options = [SLOTS[slot][col], ...(a.equip === 'db' ? [] : [SLOTS[slot][0], SLOTS[slot][1]])].map(find);
      const name = options.find(n => n && !avoid.some(k => BLOCKED[k].test(n)) && !items.some(i => i.name === n));
      if (name) items.push({name, type:'strength', sets, reps});
      if (items.length === count) break;
    }
    // uzupełnienie, gdy ograniczenia coś wycięły
    for (const s of ['glute','curl','core','biceps','triceps','row','chest']) {
      if (items.length >= count) break;
      const name = find(SLOTS[s][col]);
      if (name && !avoid.some(k => BLOCKED[k].test(name)) && !items.some(i => i.name === name)) items.push({name, type:'strength', sets, reps});
    }
    return items;
  };
  const cardio = (name, min) => ({name, type:LIB.get(name).type, min});
  const warm = cardio(avoid.includes('kolana') ? 'Rowerek stacjonarny' : 'Bieżnia', 6);
  const finisher = a.goal === 'cardio' ? [cardio('Rowerek stacjonarny', a.time <= 30 ? 10 : 20)] : [];
  const split = a.days >= 4
    ? [['Góra A',DAYSETS.upper[0]],['Dół A',DAYSETS.lower[0]],['Góra B',DAYSETS.upper[1]],['Dół B',DAYSETS.lower[1]]]
    : [['Całe ciało A',DAYSETS.full[0]],['Całe ciało B',DAYSETS.full[1]],['Całe ciało C',DAYSETS.full[2]]].slice(0,a.days);
  const weekdays = {2:[0,3], 3:[0,2,4], 4:[0,1,3,4], 5:[0,1,3,4,5]}[a.days];
  const plan = {};
  weekdays.forEach((d,i) => plan[d] = split[i]
    ? {title:split[i][0], items:[warm, ...strengthDay(split[i][1]), ...finisher]}
    : {title:'Spokojne kardio', items:[cardio('Rowerek stacjonarny', Math.min(a.time, 40))]});
  return {plan, avoid, young, sets, reps};
}

const coach = {answers:{}, step:0, result:null};
const say = (html, buttons='') => openSheet('Tosiek', `<div class="bubble">${html}</div><div class="choices">${buttons}</div>`, `<span class="mini">${TURTLE}</span>`);
const choice = (act, v, label) => `<button data-act="${act}" data-v="${esc(v)}">${label}</button>`;
const coachMenu = () => say(`Cześć${user ? ', '+esc(user.name) : ''}! Jestem Tosiek. Idę powoli, ale nie odpuszczam. W czym pomóc?`,
  choice('cstart','','📋 Ułóż mi plan') + choice('ctoday','','🗓️ Co dziś robić?') + choice('chelp','start','🌱 Jak zacząć?') + choice('chelp','rm','🏋️ Co to jest 1RM?') + choice('chelp','weight','⚖️ Jaki ciężar wybrać?') + choice('cmotivate','','💪 Zmotywuj mnie'));
const HELP = {
  start:'Zacznij od 2–3 spokojnych treningów w tygodniu. Rozgrzewka 5–10 minut, potem kilka ćwiczeń z lekkim ciężarem. Ucz się ruchu, a ciężar przyjdzie sam. Jeśli coś boli ostro, przerwij.',
  rm:'1RM to największy ciężar, jaki podniesiesz raz z dobrą techniką. Liczę go z Twoich serii, więc nie musisz ryzykować próby maksymalnej. Zobacz Postępy → Rekordy.',
  weight:'Wybierz taki, z którym po ostatnim powtórzeniu zostają Ci jeszcze 2–3 w zapasie. Gdy wszystkie serie wchodzą łatwo, dołóż najmniejszy możliwy krok.'
};
const MOTIVATE = ['Nie musisz być szybki. Wystarczy, że przyjdziesz.','Pięć minut rozgrzewki to już start. Resztę zdecydujesz potem.','Porównuj się tylko ze sobą sprzed miesiąca.','Dzień odpoczynku też należy do planu.','Gorszy trening to nadal trening. Skorupa rośnie powoli!'];

function ask() {
  const s = QUESTIONS[coach.step];
  say(`<p class="muted small">Pytanie ${coach.step+1} z ${QUESTIONS.length}</p><p>${s.q}</p>`,
    s.a.map(([v,l]) => choice('canswer', v, l)).join('')
    + (s.text ? `<label>Własnymi słowami (np. „boli mnie lewe kolano”)<input id="cnote" maxlength="120"></label>${choice('canswer','note','Zatwierdź opis')}` : ''));
}
function showResult() {
  const r = coach.result = buildPlan(coach.answers);
  say(`<p>Gotowe! Serie i powtórzenia: <b>${r.sets}×${r.reps}</b>. Zostaw 2–3 powtórzenia w zapasie.</p>
    ${r.avoid.length ? `<p class="small">Oszczędzam: ${r.avoid.join(', ')}. To prosty filtr, nie diagnoza. Przy bólu idź do fizjoterapeuty lub lekarza i przerwij ćwiczenie, które boli.</p>` : ''}
    ${r.young ? '<p class="small">Masz mniej niż 18 lat: ćwicz pod okiem trenera lub dorosłego i bez prób maksymalnych.</p>' : ''}
    ${Object.entries(r.plan).map(([d,p])=>`<h3>${DAYS[d]}: ${p.title}</h3><ul class="small">${p.items.map(i=>`<li>• ${esc(i.name)}</li>`).join('')}</ul>`).join('')}`,
    choice('csave','','✅ Zapisz jako mój plan') + choice('cstart','','Odpowiedz od nowa'));
}
