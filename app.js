/* Interfejs. */
const $app = document.getElementById('app'), $nav = document.getElementById('nav');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (n, d=0) => (Number(n)||0).toLocaleString('pl-PL', {maximumFractionDigits:d});
const dateText = (s, o={weekday:'short', day:'numeric', month:'short'}) => parseDay(s).toLocaleDateString('pl-PL', o);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);

let users = store.read('forma:users', []);
let user = null, data = null;
let sub = 'sum', planForm = {day:0, sets:3, reps:10, min:20};
let view = 'home', period = {kind:'week', offset:0}, chartEx = '', bodyKey = 'weight', installEvent = null;

function toast(text) {
  const t = document.getElementById('toast');
  (document.querySelector('dialog[open]') || document.body).append(t);   // widoczny też nad oknem
  t.textContent = text; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2800);
}
function save() {
  if (!store.write('forma:data:'+user.id, data)) toast('Nie udało się zapisać danych. Sprawdź miejsce w pamięci przeglądarki.');
}
const saveUsers = () => store.write('forma:users', users);
const go = v => { view = v; render(); scrollTo(0,0); };

async function hash(pin, id) {
  if (!crypto.subtle) return 'plain:'+pin;
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id+':'+pin));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
}

function migrate() {
  const lists = [...data.workouts.map(w => w.exercises), ...Object.values(data.plan).map(p => p.items), data.draft?.exercises || []];
  for (const list of lists) for (const e of list) e.name = ALIASES[e.name] || e.name;
}
function openUser(u) {
  user = u; data = Object.assign(emptyData(), store.read('forma:data:'+u.id, {}));
  migrate();
  checkMedals(true);
  store.write('forma:last', u.id);
  view = data.draft ? 'workout' : 'home'; render();
}

/* ---------- drobne elementy ---------- */
const stat = (value, label, extra='', tone='') => `<div class="stat ${tone}"><b>${value}</b><span>${label}</span>${extra?`<em>${extra}</em>`:''}</div>`;
const field = (name, label, attrs='', value='') => `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const decimal = 'inputmode="decimal" autocomplete="off"';

function chart(points, unit) {
  if (points.length < 2) return '<p class="muted small">Wykres pojawi się po co najmniej dwóch wpisach.</p>';
  points = points.slice(-20);
  const ys = points.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), span = hi-lo || 1;
  const X = i => 12 + i*(296/(points.length-1)), Y = v => 110 - (v-lo)/span*90;
  return `<svg class="chart" viewBox="0 0 320 135" role="img" aria-label="Wykres, od ${fmt(ys[0],1)} do ${fmt(ys.at(-1),1)} ${unit}">
    <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" points="${points.map((p,i)=>X(i)+','+Y(p.y)).join(' ')}"/>
    ${points.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p.y)}" r="3" fill="var(--accent)"><title>${dateText(p.x)}: ${fmt(p.y,1)} ${unit}</title></circle>`).join('')}
    <text x="2" y="11">max ${fmt(hi,1)} ${unit} · min ${fmt(lo,1)} ${unit}</text>
    <text x="2" y="131">${dateText(points[0].x,{day:'numeric',month:'short'})}</text>
    <text x="318" y="131" text-anchor="end">${dateText(points.at(-1).x,{day:'numeric',month:'short'})}</text></svg>`;
}

const exLine = e => e.type === 'strength'
  ? `${esc(e.name)}: ${doneSets(e).map(s => num(s.kg) ? `${fmt(num(s.reps))}×${fmt(num(s.kg),2)} kg` : `${fmt(num(s.reps))} powt.`).join(', ')}`
  : `${esc(e.name)}: ${fmt(num(e.min),1)} min${num(e.km)?`, ${fmt(num(e.km),2)} km ${num(e.min)?` (${fmt(speed(e),1)} km/h)`:''}`:''}${num(e.kcal)?`, ${fmt(num(e.kcal))} kcal`:''}`;

/* ---------- grafika ---------- */
const ICONS = {
  home:'<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  workout:'<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
  plan:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M8.5 14.5l2.5 2 4.5-4"/>',
  summary:'<path d="M5 20v-7M12 20V5M19 20v-10"/>',
  body:'<circle cx="12" cy="6" r="3"/><path d="M5 21c0-6 3-9 7-9s7 3 7 9"/>',
  profile:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1-3 9.5-3 11 0"/>',
  treadmill:'<circle cx="14" cy="4.5" r="2"/><path d="M8 11l3-3 3 2 2 3h3M12 10l-2 5 4 2v4M10 15l-2 3H4"/>',
  bike:'<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-8h6l2 8M9 7h3M10 9l3 8M15 6h3"/>'
};
const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const TONE = {treadmill:'run', bike:'bike', strength:'lift'};
const badge = type => `<span class="badge ${TONE[type]}">${icon(type === 'strength' ? 'workout' : type)}</span>`;
const THEMES = {komiks:['Komiks','#ffd83d','#e0232e'], kosmos:['Kosmos','#05071a','#7cc4ff'], zmierzch:['Zmierzch','#16143a','#a996ff'], ocean:['Ocean','#06303a','#5eead4'], sliwka:['Śliwka','#331432','#ffa1c9'], lawenda:['Lawenda','#e9e5fb','#5b43d6'],
  retro:['Retro 70','#f1dfb8','#b8461b'], lata90:['Lata 90','#0f8b8d','#ffe14d'], neon:['Neon 80','#1a0633','#ff4fd8'], piksel:['Piksel','#0f2a1d','#9bef5a'],
  nordic:['Nordic','#111822','#7dd3fc'], matcha:['Matcha','#17241b','#a3e635'], grafit:['Grafit','#141416','#f97316'], burza:['Burza','#1c2331','#c084fc'], zloto:['Złoto','#1c170b','#facc15'], kawa:['Kawa','#241914','#e2b48a']};
function applyTheme() {
  const key = THEMES[user?.theme] ? user.theme : 'zmierzch';
  document.documentElement.dataset.theme = key;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = THEMES[key][1]);
}

/* Każdy trening w tygodniu to para talerzy na sztandze. */
function barbell(done, goal, animate) {
  const w = goal <= 4 ? 24 : 14, step = w+3;
  const colors = ['var(--lift)','var(--bike)','var(--run)','var(--good)'];
  const plate = i => {
    const h = 88 - i*(goal <= 4 ? 10 : 6), full = i < done;
    const cls = full ? (animate && i === done-1 ? 'plate new' : 'plate') : 'empty';
    return [[129 - w - i*step, '-40px'], [191 + i*step, '40px']].map(([x,from]) =>
      `<rect class="${cls}" style="--from:${from}${full?`;fill:${colors[i%4]}`:''}" x="${x}" y="${50-h/2}" width="${w}" height="${h}" rx="${w/3}"/>`).join('');
  };
  return `<div class="barbell"><svg viewBox="0 0 320 100" role="img" aria-label="Cel tygodnia: ${done} z ${goal} treningów">
    <rect x="4" y="47" width="312" height="6" rx="3" fill="var(--muted)"/><rect x="132" y="44" width="56" height="12" rx="4" fill="var(--muted)"/>
    ${Array.from({length:goal}, (_,i) => plate(i)).join('')}</svg></div>`;
}

/* ---------- logowanie / rejestracja ---------- */
function welcome() {
  $nav.hidden = true;
  $app.innerHTML = `<h1>Forma</h1><p class="muted">Twój dziennik treningów. Każdy mały krok się liczy.</p>${barbell(3,3,true)}
  ${users.length ? `<h2>Kto dziś ćwiczy?</h2><div class="card"><ul>${users.map(u =>
    `<li class="item"><span>${esc(u.name)}${u.pin?' 🔒':''}</span><button data-act="login" data-id="${esc(u.id)}">Wejdź</button></li>`).join('')}</ul></div>` : ''}
  <h2>Nowy profil</h2>
  <form class="card" id="register">
    ${field('name','Imię','required maxlength="30" autocomplete="nickname"')}
    <div class="fields">
      <label>Płeć (do obliczeń)<select name="sex"><option value="">nie podaję</option><option value="f">kobieta</option><option value="m">mężczyzna</option></select></label>
      ${field('birthYear','Rok urodzenia','type="number" min="1920" max="2020"')}
      ${field('height','Wzrost (cm)','type="number" min="100" max="250"')}
      ${field('weight','Waga (kg)',decimal)}
      <label>Treningi w tygodniu<select name="goal">${[1,2,3,4,5,6].map(n=>`<option ${n===3?'selected':''}>${n}</option>`).join('')}</select></label>
      ${field('pin','PIN (opcjonalnie)','type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"')}
    </div>
    <label class="row"><input type="checkbox" name="plan" checked style="width:20px;min-height:0">Dodaj gotowy plan dla początkujących (3 dni)</label>
    <button class="primary big">Zaczynamy</button>
    <p class="muted small" style="margin-top:8px">Dane zostają na tym urządzeniu. PIN chroni przed przypadkowym wejściem, nie szyfruje danych.</p>
  </form>
  <label class="card">Masz kopię zapasową? Wczytaj ją<input type="file" accept=".json,application/json" id="import"></label>`;
}

/* ---------- start ---------- */
function home() {
  const now = new Date(), week = data.workouts.filter(w => inRange(w, periodRange('week',0)));
  const t = totals(week), goal = user.goal || 3, s = streak(data.workouts);
  const today = data.plan[weekday(now)];
  const doneDays = new Set(week.map(w => w.date)), mon = weekStart(now);
  const msg = !data.workouts.length ? 'Pierwszy trening jest najważniejszy. Może być krótki i spokojny.'
    : week.length >= goal ? 'Cel tygodnia zrobiony. Świetna robota, odpoczynek też buduje formę.'
    : week.length ? `Jeszcze ${goal-week.length} do celu tygodnia. Dasz radę.`
    : 'Nowy tydzień, czysta karta. Zacznij od jednego treningu.';
  return `<h1>Cześć, ${esc(user.name)}!</h1><p class="muted">${msg}</p>
  ${barbell(Math.min(week.length,goal), goal, true)}
  <div class="row between"><h3>Ten tydzień</h3><span class="muted">${week.length} z ${goal} treningów</span></div>
  <div class="days">${DAYS.map((d,i) => { const k = iso(addDays(mon,i));
    return `<div class="${doneDays.has(k)?'done':data.plan[i]?'plan':''} ${k===iso(now)?'today':''}">${d}<i>${doneDays.has(k)?'✓':addDays(mon,i).getDate()}</i></div>`; }).join('')}</div>
  <div class="card hi" style="margin-top:20px"><h3>${today ? 'Na dziś: '+esc(today.title) : 'Dziś bez zaplanowanego treningu'}</h3>
    <p class="small muted">${today ? `Liczba ćwiczeń: ${today.items.length}. Zaczynasz od: ${esc(today.items[0]?.name)}.` : 'Możesz odpocząć albo zrobić coś lekkiego.'}</p>
    ${data.draft ? '<button class="primary big" data-act="resume">Wróć do trwającego treningu</button>'
      : `${today?`<button class="primary big" data-act="start" data-day="${weekday(now)}">Rozpocznij plan</button>`:''}
         <button class="${today?'':'primary '}big" data-act="start">Wolny trening</button>`}</div>
  <div class="grid">${stat(s, 'tygodni z rzędu 🔥','', 'bike')}${stat(fmt(t.minutes),'minut w tym tygodniu')}${stat(fmt(t.km,1),'km w tym tygodniu','','run')}${stat(fmt(t.volume),'kg podniesione','','lift')}</div>
  <button class="big" data-act="go" data-view="summary">Podsumowanie tygodnia i miesiąca</button>`;
}

/* ---------- trening ---------- */
let restEnd = 0;
const mmss = s => `${Math.floor(s/60)}:${pad(s%60)}`;
const clockText = () => restEnd ? mmss(Math.max(0, Math.ceil((restEnd-Date.now())/1000)))
  : data?.draft ? mmss(Math.max(0, Math.floor((Date.now()-data.draft.started)/1000))) : '0:00';
function tick() {
  if (restEnd && Date.now() >= restEnd) { restEnd = 0; navigator.vibrate?.(300); toast('Koniec przerwy. Następna seria!'); }
  const c = document.getElementById('clock'); if (!c) return;
  c.textContent = clockText(); document.getElementById('clocklabel').textContent = restEnd ? 'przerwa' : 'czas treningu';
}
setInterval(tick, 500);

const newSet = prev => ({reps: prev?.reps || '', kg: prev?.kg || ''});
const lastOf = name => { for (let i = data.workouts.length-1; i >= 0; i--) { const e = data.workouts[i].exercises.find(x => x.name === name); if (e) return e; } };

function makeExercise(name, type, item) {
  if (type !== 'strength') return {name, type, min:item?.min || '', km:'', kcal:'', incline:'', effort:2};
  const prev = lastOf(name), n = item?.sets || 3;
  return {name, type, sets: Array.from({length:n}, (_,i) =>
    ({reps: item?.reps || '', kg: (prev && doneSets(prev)[i]?.kg) || ''}))};
}

function startWorkout(day) {
  const p = day === undefined ? null : data.plan[day];
  data.draft = {id:uid(), title: p?.title || 'Wolny trening', started:Date.now(), date:iso(new Date()), minutes:'',
    exercises: (p?.items || []).map(i => makeExercise(i.name, i.type, i))};
  save(); go('workout');
}

function workout() {
  const d = data.draft;
  if (!d) return `<h1>Trening</h1><p class="muted">Wybierz, od czego zaczynasz.</p>
    <button class="primary big" data-act="start">Wolny trening</button>
    ${Object.entries(data.plan).map(([i,p])=>`<button class="big" data-act="start" data-day="${i}">${DAYS[i]} · ${esc(p.title)}</button>`).join('')}
    <h2>Historia</h2>${data.workouts.length ? `<div class="card"><ul>${data.workouts.slice().reverse().slice(0,30).map(w =>
      `<li class="item"><span class="grow">${esc(w.title)}<br><span class="muted small">${dateText(w.date)} · ${fmt(w.minutes)} min</span></span><button data-act="show" data-id="${esc(w.id)}">Zobacz</button></li>`).join('')}</ul></div>` : '<p class="muted">Tu pojawią się ukończone treningi.</p>'}`;
  const inp = (i, key, label, value) => `<label>${label}<input ${decimal} data-ex="${i}" data-key="${key}" value="${esc(value)}"></label>`;
  return `<h1>${esc(d.title)}</h1><p class="muted small">Zapisuje się na bieżąco. Zacznij spokojnie od rozgrzewki.</p>
  <div class="card timer"><div class="row between"><div><b id="clock">${clockText()}</b><br><span class="muted small" id="clocklabel">${restEnd?'przerwa':'czas treningu'}</span></div>
    <div class="row">${[60,90,120].map(s=>`<button data-act="rest" data-s="${s}" aria-label="Przerwa ${s} sekund">⏱ ${s} s</button>`).join('')}</div></div></div>
  ${d.exercises.map((e,i) => `<div class="card"><div class="row">${thumb(e.name, e.type)}<h3 class="grow">${esc(e.name)}</h3><button class="link danger" data-act="delex" data-ex="${i}">Usuń</button></div>
    ${e.type === 'strength' ? `${lastOf(e.name) ? `<p class="muted small">Ostatnio – ${exLine(lastOf(e.name))}</p>` : '<p class="muted small">Wybierz ciężar, z którym zostają Ci 2–3 powtórzenia w zapasie.</p>'}
      <div class="set small muted"><span></span><span>powtórzenia</span><span>kg</span></div>
      ${e.sets.map((s,j) => `<div class="set"><span class="muted small">${j+1}.</span>
        <input ${decimal} aria-label="Powtórzenia, seria ${j+1}" data-ex="${i}" data-set="${j}" data-key="reps" value="${esc(s.reps)}">
        <input ${decimal} aria-label="Ciężar w kg, seria ${j+1}" data-ex="${i}" data-set="${j}" data-key="kg" value="${esc(s.kg)}">
        <button aria-label="Usuń serię" data-act="delset" data-ex="${i}" data-set="${j}">×</button></div>`).join('')}
      <button class="link" data-act="addset" data-ex="${i}">+ seria</button>`
    : `<div class="fields">${inp(i,'min','Czas (min)',e.min)}${inp(i,'km','Dystans (km)',e.km)}
        ${e.type === 'treadmill' ? inp(i,'incline','Nachylenie (%)',e.incline)
          : `<label>Wysiłek<select data-ex="${i}" data-key="effort">${[[1,'lekki'],[2,'średni'],[3,'mocny']].map(([v,l])=>`<option value="${v}" ${+e.effort===v?'selected':''}>${l}</option>`).join('')}</select></label>`}
        ${inp(i,'kcal','Kalorie (kcal)',e.kcal ?? '')}</div>
        <p class="muted small" style="margin-top:8px">Przepisz kalorie z wyświetlacza albo zostaw puste, a policzymy je w przybliżeniu.</p>`}
  </div>`).join('')}
  <button class="big" data-act="addex">＋ Dodaj ćwiczenie</button>
  <div class="card"><label>Całkowity czas treningu (min), puste = licz automatycznie<input ${decimal} id="minutes" value="${esc(d.minutes)}"></label></div>
  <button class="primary big" data-act="finish">Zakończ trening</button>
  <button class="link danger big" data-act="discard">Porzuć trening</button>`;
}

function finish() {
  const d = data.draft;
  const exercises = d.exercises.filter(isDone).map(e => e.type === 'strength' ? {...e, sets:doneSets(e)} : e);
  if (!exercises.length) return toast('Wpisz choć jedną serię albo czas, dystans lub kalorie.');
  const cardio = exercises.reduce((a,e) => a + num(e.min), 0);
  const sets = exercises.reduce((a,e) => a + doneSets(e).length, 0);
  let auto = Math.round((Date.now() - d.started)/60000);
  if (auto > 240 || auto < cardio + sets) auto = Math.round(cardio + sets*2.5);   // np. wpis po fakcie
  const w = {id:d.id, date:d.date, title:d.title, exercises, minutes: Math.round(num(d.minutes)) || Math.max(1,auto)};
  w.kcal = calories(w, latest(data.body,'weight'));
  data.workouts.push(w); data.draft = null; restEnd = 0; save();
  view = 'done:'+w.id; render(); scrollTo(0,0); checkMedals();
}

function funFact(t) {
  if (t.volume >= 1200) return `Łącznie ${fmt(t.volume)} kg – to mniej więcej ${fmt(t.volume/1200,1)} × waga małego samochodu 🚗`;
  if (t.volume > 0) return `Łącznie ${fmt(t.volume)} kg – jak ${fmt(t.volume/10)} zgrzewek wody (ok. 10 kg każda) 💧`;
  if (t.km > 0) return `${fmt(t.km,2)} km – to około ${fmt(t.km*1000/400,1)} okrążeń stadionu 🏟️`;
  return `${fmt(t.minutes)} minut dla siebie. To się liczy 💪`;
}

function done(id) {
  const idx = data.workouts.findIndex(w => w.id === id), w = data.workouts[idx];
  if (!w) return home();
  const t = totals([w]), prs = records(w, data.workouts.slice(0,idx));
  const prev = data.workouts.slice(0,idx).reverse().find(x => x.title === w.title);
  const delta = (now, old, unit) => prev && old ? `${now>=old?'+':''}${fmt(now-old,1)} ${unit} vs ostatnio` : '';
  const p = prev ? totals([prev]) : {};
  const typed = w.exercises.every(e => e.type !== 'strength' && num(e.kcal));
  return `<h1>Brawo, ${esc(user.name)}! 🎉</h1><p class="muted">${esc(w.title)}, ${dateText(w.date)}</p><div class="card"><b>${praise(w,prs)}</b></div>
  ${barbell(Math.min(data.workouts.filter(x => inRange(x,periodRange('week',0,parseDay(w.date)))).length, user.goal||3), user.goal||3, true)}
  <div class="card hi"><b>${funFact(t)}</b></div>
  <div class="grid">${stat(fmt(w.minutes),'minut',delta(w.minutes,prev?.minutes,'min'))}${stat((typed?'':'~')+fmt(w.kcal), typed?'kcal':'kcal (w tym szacunek)','','bike')}
    ${t.sets?stat(fmt(t.volume),'kg objętości',delta(t.volume,p.volume,'kg'),'lift')+stat(`${t.sets} / ${fmt(t.reps)}`,'serie / powtórzenia'):''}
    ${t.cardioMin?stat(fmt(t.km,2),'km',delta(t.km,p.km,'km'),'run')+stat(fmt(t.cardioMin),'minut kardio'):''}</div>
  ${prs.length ? `<div class="card"><h3>Nowe rekordy 🏆</h3><ul>${prs.map(r=>`<li class="item"><span>${esc(r.name)}<br><span class="muted small">${r.label}</span></span><b>${fmt(r.value,1)}</b></li>`).join('')}</ul></div>` : ''}
  <div class="card"><ul>${w.exercises.map(e=>`<li class="item">${thumb(e.name, e.type)}<span class="grow">${exLine(e)}</span></li>`).join('')}</ul></div>
  <div class="card"><h3>Jak się czułeś/aś?</h3><div class="row wrap" style="margin-top:8px">${['😮‍💨 ciężko','🙂 w sam raz','💪 świetnie'].map(f=>`<button class="chip ${w.feel===f?'on':''}" data-act="feel" data-id="${esc(w.id)}" data-v="${f}">${f}</button>`).join('')}</div>
    ${w.feel?.includes('ciężko') ? '<p class="small muted" style="margin-top:8px">Następnym razem możesz zmniejszyć ciężar lub tempo. To też postęp.</p>' : ''}</div>
  <button class="primary big" data-act="go" data-view="home">Gotowe</button>
  <button class="big" data-act="share" data-id="${esc(w.id)}">📤 Udostępnij jako obrazek</button>
  <button class="big" data-act="repeat" data-id="${esc(w.id)}">🔁 Powtórz ten trening</button>
  <button class="link danger big" data-act="delworkout" data-id="${esc(w.id)}">Usuń ten trening</button>`;
}

/* ---------- plan ---------- */
function plan() {
  return `<h1>Plan treningowy</h1><p class="muted">Dla początkujących: 2–3 dni w tygodniu i dzień przerwy między siłowymi.</p>
  ${DAYS.map((d,i) => { const p = data.plan[i];
    return `<div class="card"><div class="row between"><h3>${d}</h3>${p?`<button class="link danger" data-act="clearday" data-day="${i}">Wyczyść dzień</button>`:'<span class="muted small">odpoczynek</span>'}</div>
    ${p ? `<label>Nazwa<input data-title="${i}" value="${esc(p.title)}" maxlength="40"></label><ul>${p.items.map((x,j)=>`<li class="item"><span class="grow">${esc(x.name)}<span class="row wrap edit">${(x.type==='strength'?[['sets','serie'],['reps','powt.']]:[['min','minuty']]).map(([k,l])=>`<label>${l}<input inputmode="numeric" data-edit="${k}" data-day="${i}" data-item="${j}" value="${esc(x[k])}"></label>`).join('')}</span></span><button aria-label="Usuń" data-act="delitem" data-day="${i}" data-item="${j}">×</button></li>`).join('')}</ul>`:''}</div>`; }).join('')}
  <h2>Dodaj do planu</h2>
  <div class="card"><label>Dzień<select id="pday">${DAYS.map((d,i)=>`<option value="${i}" ${planForm.day==i?'selected':''}>${d}</option>`).join('')}</select></label>
    <div class="fields">${['sets:Serie','reps:Powtórzenia','min:Minuty (kardio)'].map(x=>{const [k,l]=x.split(':'); return `<label>${l}<input inputmode="numeric" data-plan="${k}" value="${esc(planForm[k])}"></label>`}).join('')}</div>
    <button class="primary big" data-act="planadd">Wybierz ćwiczenie</button></div>
  <button class="big" data-act="coach">🐢 Niech Tosiek ułoży plan</button>
  <button class="big" data-act="beginner">Wczytaj plan dla początkujących</button>`;
}

/* ---------- podsumowania i postępy ---------- */
const subTabs = () => `<h1>Postępy</h1><div class="row wrap">${[['sum','Podsumowania'],['cal','Kalendarz'],['rec','Rekordy i 1RM'],['medals','Medale'],['calc','Kalkulator']].map(([v,l])=>`<button class="chip ${sub===v?'on':''}" data-act="sub" data-v="${v}">${l}</button>`).join('')}</div>`;
function summary() {
  if (sub !== 'sum') return subTabs() + ({rec:recordsView, cal:calendarView, medals:medalsView, calc:calcView})[sub]();
  const {kind, offset} = period, range = periodRange(kind, offset), prevRange = periodRange(kind, offset-1);
  const list = data.workouts.filter(w => inRange(w,range)), t = totals(list), p = totals(data.workouts.filter(w => inRange(w,prevRange)));
  const label = kind === 'week'
    ? `${range[0].toLocaleDateString('pl-PL',{day:'numeric',month:'short'})} – ${addDays(range[1],-1).toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'})}`
    : range[0].toLocaleDateString('pl-PL',{month:'long',year:'numeric'});
  const cmp = (a,b) => b ? `${a>=b?'▲':'▼'} ${fmt(Math.abs(a-b),1)} vs poprzedni` : '';
  const days = Math.round((range[1]-range[0])/DAY);
  const perDay = Array.from({length:days},(_,i) => totals(list.filter(w => w.date === iso(addDays(range[0],i)))).minutes);
  const max = Math.max(30,...perDay), bw = 310/days;
  const bars = `<svg class="chart" viewBox="0 0 320 110" role="img" aria-label="Minuty treningu w kolejnych dniach">${perDay.map((v,i)=>
    `<rect x="${5+i*bw}" y="${90-v/max*80}" width="${bw*.7}" height="${Math.max(2,v/max*80)}" rx="2" fill="${v?'var(--accent)':'var(--line)'}"><title>${fmt(v)} min</title></rect>
     ${kind==='week' ? `<text x="${5+i*bw+bw*.35}" y="106" text-anchor="middle">${DAYS[i]}</text>` : (i%5===0?`<text x="${5+i*bw}" y="106">${i+1}</text>`:'')}`).join('')}</svg>`;
  const goal = Math.round((user.goal||3) * (kind==='week' ? 1 : days/7));
  const names = [...new Set(data.workouts.flatMap(w => w.exercises.map(e=>e.name)))].sort();
  if (!names.includes(chartEx)) chartEx = names[0] || '';
  const type = data.workouts.flatMap(w=>w.exercises).find(e=>e.name===chartEx)?.type;
  const useKm = data.workouts.flatMap(w=>w.exercises).filter(e=>e.name===chartEx).every(e => num(e.km));
  const points = data.workouts.slice().sort((a,b)=>a.date.localeCompare(b.date)).flatMap(w => {
    const es = w.exercises.filter(e=>e.name===chartEx); if (!es.length) return [];
    const y = type === 'strength' ? Math.max(...es.map(e => Math.max(0,...doneSets(e).map(s=>num(s.kg))))) : es.reduce((a,e)=>a+num(useKm ? e.km : e.min),0);
    return [{x:w.date, y}];
  });
  const unit = type === 'strength' ? 'kg' : useKm ? 'km' : 'min';
  const all = totals(data.workouts);
  return `${subTabs()}
  <div class="row" style="margin-top:12px"><button class="chip ${kind==='week'?'on':''}" data-act="kind" data-v="week">Tydzień</button><button class="chip ${kind==='month'?'on':''}" data-act="kind" data-v="month">Miesiąc</button></div>
  <div class="row between" style="margin-top:12px"><button aria-label="Poprzedni okres" data-act="shift" data-v="-1">‹</button><b>${label}</b><button aria-label="Następny okres" data-act="shift" data-v="1" ${offset>=0?'disabled':''}>›</button></div>
  <div class="card hi">${!t.count ? 'Brak treningów w tym okresie. Każdy powrót to dobry powrót.' : t.count >= goal ? `Cel osiągnięty: ${t.count} z ${goal} treningów. Świetnie! 🌟` : `${t.count} z ${goal} planowanych treningów. Każdy z nich buduje nawyk.`}</div>
  <div class="grid">${stat(t.count,'treningów',cmp(t.count,p.count))}${stat(fmt(t.minutes),'minut',cmp(t.minutes,p.minutes))}${stat(fmt(t.km,1),'km',cmp(t.km,p.km))}${stat(fmt(t.volume),'kg objętości',cmp(t.volume,p.volume))}${stat(fmt(t.sets),'serii',cmp(t.sets,p.sets))}${stat('~'+fmt(t.kcal),'kcal',cmp(t.kcal,p.kcal))}</div>
  <div class="card"><h3>Minuty dzień po dniu</h3>${bars}</div>
  ${muscleMap(list)}
  <h2>Postęp w ćwiczeniu</h2>
  ${names.length ? `<div class="card"><select id="chartex" aria-label="Ćwiczenie">${names.map(n=>`<option ${n===chartEx?'selected':''}>${esc(n)}</option>`).join('')}</select>${chart(points, unit)}</div>` : '<p class="muted">Ukończ trening, żeby zobaczyć postępy.</p>'}
  <h2>Od początku</h2><div class="grid">${stat(all.count,'treningów')}${stat(fmt(all.minutes/60,1),'godzin')}${stat(fmt(all.km,1),'km')}${stat(fmt(all.volume/1000,1),'ton podniesionych')}</div>`;
}

/* ---------- ciało ---------- */
const BODY = {weight:['Waga','kg'], fat:['Tkanka tłuszczowa','%'], height:['Wzrost','cm'], neck:['Szyja','cm'], chest:['Klatka','cm'], waist:['Talia','cm'], hips:['Biodra','cm'], arm:['Ramię','cm'], thigh:['Udo','cm'], calf:['Łydka','cm']};

function body() {
  const s = bodyStats(user, data.body);
  const points = data.body.filter(b => num(b[bodyKey])).map(b => ({x:b.date, y:num(b[bodyKey])}));
  const change = points.length > 1 ? points.at(-1).y - points[0].y : null;
  const cards = [
    s.kg && stat(fmt(s.kg,1)+' kg','waga'),
    s.bmi && stat(fmt(s.bmi,1),'BMI',s.bmi<18.5?'poniżej normy':s.bmi<25?'w normie':s.bmi<30?'powyżej normy':'wysokie'),
    s.fat && stat(fmt(s.fat,1)+'%','tkanka tłuszczowa',s.fatSource),
    s.lean && stat(fmt(s.lean,1)+' kg','masa beztłuszczowa',`tłuszcz: ${fmt(s.fatKg,1)} kg`),
    s.ffmi && stat(fmt(s.ffmi,1),'FFMI (indeks mięśni)'),
    s.bmr && stat('~'+fmt(s.bmr),'kcal: przemiana podstawowa'),
    s.tdee && stat('~'+fmt(s.tdee),'kcal: dzienne zapotrzebowanie'),
    s.whtr && stat(fmt(s.whtr,2),'talia / wzrost',s.whtr<0.5?'poniżej 0,5 – dobrze':'warto obserwować'),
    s.whr && stat(fmt(s.whr,2),'talia / biodra')
  ].filter(Boolean).join('');
  return `<h1>Ciało</h1><p class="muted">Liczby to tylko wskazówki. Liczy się trend i samopoczucie.</p>
  ${cards ? `<div class="grid">${cards}</div>` : ''}
  <p class="muted small" style="margin-top:8px">${s.adult ? 'Wyniki są szacunkowe i nie zastępują porady lekarza. BMI nie odróżnia mięśni od tłuszczu.' : 'Wskaźniki dla dorosłych pokazujemy od 18 lat (wymagany rok urodzenia w profilu).'}</p>
  <h2>Nowy pomiar</h2><form class="card" id="measure">
    ${field('date','Data',`type="date" required max="${iso(new Date())}"`,iso(new Date()))}
    <div class="fields">${Object.entries(BODY).map(([k,[l,u]])=>field(k,`${l} (${u})`,decimal)).join('')}</div>
    <button class="primary big">Zapisz pomiar</button><p class="muted small" style="margin-top:8px">Wypełnij tylko to, co chcesz. Talię mierz na wysokości pępka.</p></form>
  <h2>Historia</h2><div class="card"><select id="bodykey" aria-label="Pomiar">${Object.entries(BODY).map(([k,[l]])=>`<option value="${k}" ${k===bodyKey?'selected':''}>${l}</option>`).join('')}</select>
    ${chart(points, BODY[bodyKey][1])}${change!==null?`<p class="small">Zmiana od pierwszego wpisu: <b>${change>0?'+':''}${fmt(change,1)} ${BODY[bodyKey][1]}</b></p>`:''}</div>
  ${data.body.length ? `<div class="card"><ul>${data.body.slice().reverse().slice(0,20).map(b=>`<li class="item"><span class="grow">${dateText(b.date,{day:'numeric',month:'short',year:'numeric'})}<br><span class="muted small">${Object.entries(BODY).filter(([k])=>num(b[k])).map(([k,[l,u]])=>`${l}: ${fmt(num(b[k]),1)} ${u}`).join(' · ')}</span></span><button aria-label="Usuń pomiar" data-act="delbody" data-id="${esc(b.id)}">×</button></li>`).join('')}</ul></div>`:''}`;
}

/* ---------- profil ---------- */
function profile() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<h1>Profil</h1>
  <form class="card" id="profile">${field('name','Imię','required maxlength="30"',user.name)}
    <div class="fields"><label>Płeć<select name="sex">${[['','nie podaję'],['f','kobieta'],['m','mężczyzna']].map(([v,l])=>`<option value="${v}" ${user.sex===v?'selected':''}>${l}</option>`).join('')}</select></label>
    ${field('birthYear','Rok urodzenia','type="number" min="1920" max="2020"',user.birthYear||'')}
    ${field('height','Wzrost (cm)','type="number" min="100" max="250"',user.height||'')}
    ${field('goal','Treningi w tygodniu','type="number" min="1" max="7"',user.goal)}</div>
    <button class="primary big">Zapisz</button></form>
  <div class="card"><h3>Kolory aplikacji</h3><div class="swatches">${Object.entries(THEMES).map(([k,[l,bg,ac]])=>
    `<button class="${(user.theme||'zmierzch')===k?'on':''}" aria-pressed="${(user.theme||'zmierzch')===k}" data-act="theme" data-v="${k}"><i style="background:linear-gradient(135deg,${bg} 50%,${ac} 50%)"></i>${l}</button>`).join('')}</div></div>
  <div class="card"><h3>Zainstaluj aplikację</h3>
    ${installed ? '<p class="muted small">Aplikacja jest już zainstalowana.</p>' : installEvent ? '<button class="primary big" data-act="install">Zainstaluj na urządzeniu</button>'
      : `<p class="muted small">${ios ? 'iPhone/iPad: otwórz w Safari → Udostępnij → „Do ekranu początkowego”.' : 'W menu przeglądarki wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.'}</p>`}</div>
  <div class="card"><h3>Kopia zapasowa</h3><p class="muted small">Dane są tylko na tym urządzeniu. Pobieraj kopię co jakiś czas, np. raz w miesiącu.</p>
    <button class="big" data-act="export">Pobierz kopię</button></div>
  <button class="big" data-act="logout">Zmień użytkownika</button>
  <button class="link danger big" data-act="remove">Usuń ten profil i jego dane</button>`;
}

/* ---------- render ---------- */
const TABS = [['home','Start'],['workout','Trening'],['plan','Plan'],['summary','Postępy'],['body','Ciało'],['profile','Profil']];
function render() {
  applyTheme();
  document.getElementById('turtle').hidden = !user;
  if (!user) return welcome();
  $nav.hidden = false;
  $nav.innerHTML = TABS.map(([v,l]) => `<button class="${view===v?'on':''}" data-act="go" data-view="${v}">${icon(v)}${l}</button>`).join('');
  $app.innerHTML = view.startsWith('done:') ? done(view.slice(5)) : {home, workout, plan, summary, body, profile}[view]();
}
const rerender = () => { const y = scrollY; render(); scrollTo(0,y); };

/* ---------- zdarzenia ---------- */
const actions = {
  async login(el) {
    const u = users.find(x => x.id === el.dataset.id); if (!u) return;
    if (u.pin) { const pin = prompt(`PIN dla: ${u.name}`); if (pin === null) return;
      if (await hash(pin,u.id) !== u.pin) return toast('Nieprawidłowy PIN.'); }
    openUser(u); shortcut();
  },
  go: el => go(el.dataset.view),
  start: el => data.draft ? go('workout') : startWorkout(el.dataset.day),
  resume: () => go('workout'),
  addset: el => { const e = data.draft.exercises[el.dataset.ex]; e.sets.push(newSet(e.sets.at(-1))); save(); rerender(); },
  delset: el => { data.draft.exercises[el.dataset.ex].sets.splice(+el.dataset.set,1); save(); rerender(); },
  delex: el => { if (!confirm('Usunąć ćwiczenie z treningu?')) return; data.draft.exercises.splice(+el.dataset.ex,1); save(); rerender(); },
  finish,
  discard: () => { if (confirm('Porzucić trwający trening?')) { data.draft = null; save(); go('home'); } },
  show: el => go('done:'+el.dataset.id),
  feel: el => { data.workouts.find(w => w.id === el.dataset.id).feel = el.dataset.v; save(); rerender(); },
  delworkout: el => { if (confirm('Usunąć ten trening?')) { data.workouts = data.workouts.filter(w => w.id !== el.dataset.id); save(); go('workout'); } },
  clearday: el => { if (confirm('Wyczyścić ten dzień?')) { delete data.plan[el.dataset.day]; save(); rerender(); } },
  delitem: el => { const p = data.plan[el.dataset.day]; p.items.splice(+el.dataset.item,1); if (!p.items.length) delete data.plan[el.dataset.day]; save(); rerender(); },
  theme: el => { user.theme = el.dataset.v; saveUsers(); rerender(); },
  rest: el => { restEnd = Date.now() + el.dataset.s*1000; tick(); },
  addex: () => openPicker('Dodaj ćwiczenie', (name,type) => { data.draft.exercises.push(makeExercise(name,type)); save(); rerender(); toast('Dodano: '+name); }),
  planadd: () => openPicker('Dodaj do planu', (name,type) => {
    const d = data.plan[planForm.day] ||= {title:'Mój trening', items:[]};
    d.items.push({name, type, sets:num(planForm.sets)||3, reps:num(planForm.reps)||10, min:num(planForm.min)||20}); save(); rerender(); toast('Dodano do planu.'); }),
  picked: el => { const name = el.dataset.name; closeSheet(); pick.onPick(name, LIB.get(name)?.type || el.dataset.type || 'strength'); },
  pgroup: el => { pick.group = el.dataset.v; drawPicker(); },
  pequip: el => { pick.equip = el.dataset.v; drawPicker(); },
  close: () => closeSheet(),
  sub: el => { sub = el.dataset.v; rerender(); },
  beginner: () => { if (!Object.keys(data.plan).length || confirm('Zastąpić obecny plan?')) { data.plan = BEGINNER_PLAN(); save(); rerender(); toast('Plan wczytany.'); } },
  kind: el => { period = {kind:el.dataset.v, offset:0}; rerender(); },
  shift: el => { period.offset = Math.min(0, period.offset + +el.dataset.v); rerender(); },
  delbody: el => { if (confirm('Usunąć pomiar?')) { data.body = data.body.filter(b => b.id !== el.dataset.id); save(); rerender(); } },
  async install() { installEvent.prompt(); await installEvent.userChoice; installEvent = null; rerender(); },
  export() {
    const {pin, ...safe} = user;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({app:'forma', version:1, user:safe, data}, null, 2)], {type:'application/json'}));
    a.download = `forma-kopia-${iso(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  logout: () => { user = data = null; store.remove('forma:last'); render(); },
  remove: () => { if (!confirm(`Na pewno usunąć profil „${user.name}” i wszystkie jego dane? Tego nie da się cofnąć.`)) return;
    store.remove('forma:data:'+user.id); users = users.filter(u => u.id !== user.id); saveUsers(); actions.logout(); }
};
Object.assign(actions, coachActions, {
  calday: el => { calDay = el.dataset.v; rerender(); },
  calshift: el => { calOffset = Math.min(0, calOffset + +el.dataset.v); calDay = ''; rerender(); },
  share: el => shareCard(el.dataset.id),
  repeat: el => { if (data.draft) return go('workout'); const w = data.workouts.find(x => x.id === el.dataset.id);
    data.draft = {id:uid(), title:w.title, started:Date.now(), date:iso(new Date()), minutes:'', exercises:w.exercises.map(e => makeExercise(e.name, e.type, {sets:doneSets(e).length || 3, reps:doneSets(e)[0]?.reps, min:e.min}))}; save(); go('workout'); }
});
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el) actions[el.dataset.act](el); });

document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'q') { pick.q = el.value; return drawPicker(); }
  if (d.calc) { calc[d.calc] = el.value; const o = calcOutput(); document.getElementById('out-rm').innerHTML = o.rm; document.getElementById('out-plates').innerHTML = o.plates; return; }
  if (d.plan) { planForm[d.plan] = el.value; return; }
  if (d.res) { const v = Math.min(d.res === 'min' ? 300 : 100, Math.round(num(el.value))); if (v) coach.result.plan[d.day].items[d.item][d.res] = v; return; }
  if (d.edit) { const v = Math.min(d.edit === 'min' ? 300 : 100, Math.round(num(el.value))); if (v) { data.plan[d.day].items[d.item][d.edit] = v; save(); } return; }
  if (d.ex !== undefined) {
    const ex = data.draft.exercises[d.ex];
    (d.set !== undefined ? ex.sets[d.set] : ex)[d.key] = el.value; save();
  } else if (el.id === 'minutes') { data.draft.minutes = el.value; save(); }
  else if (d.title !== undefined) { data.plan[d.title].title = el.value; save(); }
});

document.addEventListener('change', e => {
  if (e.target.id === 'chartex') { chartEx = e.target.value; rerender(); }
  if (e.target.id === 'bodykey') { bodyKey = e.target.value; rerender(); }
  if (e.target.id === 'import') importFile(e.target.files[0]);
  if (e.target.id === 'pday') planForm.day = +e.target.value;
});

/* Przyjmujemy z pliku tylko dane o oczekiwanym kształcie. */
function cleanBackup(raw) {
  if (raw?.app !== 'forma' || !raw.user?.name || !Array.isArray(raw.data?.workouts) || !Array.isArray(raw.data?.body)) throw 0;
  const str = (v,n=120) => String(v ?? '').slice(0,n);
  const type = t => ['treadmill','bike','strength'].includes(t) ? t : 'strength';
  const date = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw 0; return s; };
  const ex = e => type(e.type) === 'strength'
    ? {name:str(e.name), type:'strength', sets:(e.sets||[]).map(s=>({reps:num(s.reps), kg:num(s.kg)}))}
    : {name:str(e.name), type:type(e.type), min:num(e.min), km:num(e.km), kcal:num(e.kcal), incline:num(e.incline), effort:[1,2,3].includes(+e.effort)?+e.effort:2};
  const plan = {};
  for (let i=0;i<7;i++) { const p = raw.data.plan?.[i]; if (p) plan[i] = {title:str(p.title,40), items:(p.items||[]).map(x=>({name:str(x.name), type:type(x.type), sets:num(x.sets)||3, reps:num(x.reps)||10, min:num(x.min)||20}))}; }
  const u = raw.user;
  return {
    user:{id:uid(), name:str(u.name,30), sex:['m','f'].includes(u.sex)?u.sex:'', birthYear:num(u.birthYear), height:num(u.height), goal:num(u.goal)||3},
    data:{draft:null, plan, medals:Object.fromEntries(Object.entries(raw.data.medals||{}).filter(([k,v])=>/^[a-z]+\d+$/.test(k) && /^\d{4}-\d\d-\d\d$/.test(v))),
      workouts:raw.data.workouts.map(w=>({id:uid(), date:date(w.date), title:str(w.title,40), minutes:num(w.minutes), kcal:num(w.kcal), feel:str(w.feel,20), exercises:(w.exercises||[]).map(ex)})),
      body:raw.data.body.map(b=>({id:uid(), date:date(b.date), ...Object.fromEntries(Object.keys(BODY).filter(k=>num(b[k])).map(k=>[k,num(b[k])]))}))}
  };
}
async function importFile(file) {
  if (!file) return;
  try {
    const b = cleanBackup(JSON.parse(await file.text()));
    if (!store.write('forma:data:'+b.user.id, b.data)) throw 0;
    users.push(b.user); saveUsers(); openUser(b.user); toast('Kopia wczytana jako nowy profil.');
  } catch { toast('To nie wygląda na poprawną kopię z aplikacji Forma.'); }
}

document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, f = Object.fromEntries(new FormData(form));
  const basics = () => ({name:f.name.trim(), sex:f.sex, birthYear:num(f.birthYear), height:num(f.height), goal:Math.min(7,num(f.goal)||3)});
  if (form.id === 'register') {
    if (!f.name.trim()) return toast('Podaj imię.');
    const u = {id:uid(), ...basics()};
    if (f.pin) u.pin = await hash(f.pin, u.id);
    const d = emptyData();
    if (f.plan) d.plan = BEGINNER_PLAN();
    if (num(f.weight)) d.body.push({id:uid(), date:iso(new Date()), weight:num(f.weight)});
    users.push(u);
    if (!saveUsers() || !store.write('forma:data:'+u.id, d)) toast('Przeglądarka blokuje zapis – wyłącz tryb prywatny.');
    navigator.storage?.persist?.();
    openUser(u);
  } else if (form.id === 'profile') {
    if (!f.name.trim()) return toast('Podaj imię.');
    Object.assign(user, basics()); saveUsers(); rerender(); toast('Zapisano.');
  } else if (form.id === 'measure') {
    const entry = {id:uid(), date:f.date};
    for (const k of Object.keys(BODY)) if (num(f[k])) entry[k] = num(f[k]);
    if (Object.keys(entry).length === 2) return toast('Wpisz przynajmniej jedną wartość.');
    data.body.push(entry); data.body.sort((a,b) => a.date.localeCompare(b.date)); save(); rerender(); toast('Pomiar zapisany.'); checkMedals();
  }
});

addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (view === 'profile') rerender(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

document.getElementById('turtle').innerHTML = TURTLE;
const last = users.find(u => u.id === store.read('forma:last', null) && !u.pin);
last ? openUser(last) : render();
/* Skróty z ikony aplikacji. */
function shortcut() {
  const action = new URLSearchParams(location.search).get('akcja'); if (!user || !action) return;
  history.replaceState(null,'',location.pathname);
  if (action === 'trening') go('workout'); if (action === 'postepy') go('summary'); if (action === 'tosiek') coachMenu();
}
shortcut();
