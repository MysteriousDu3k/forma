/* Trener Tosiek: ankieta, układanie planu i edytowalny podgląd. */
const CARDIO = ['Bieżnia','Rowerek stacjonarny','Orbitrek (trenażer eliptyczny)','Wioślarz (ergometr wioślarski)','Wchodzenie na schody na maszynie typu StairMaster / stepper','Air Bike (Assault Bike)'].filter(n => LIB.has(n));
const CARDIO_SHORT = ['Bieżnia','Rowerek','Orbitrek','Wioślarz','Schody','Air Bike'];
const TIMES = [10,20,30,45,60,75,90], CARDIO_MIN = [5,10,15,20,30,45,60];

const QUESTIONS = [
  {key:'health', q:'Najpierw zdrowie. Czy masz ból w klatce, omdlenia, chorobę serca, jesteś w ciąży albo lekarz ograniczył Ci wysiłek?', a:[['no','Nie'],['yes','Tak lub nie wiem']]},
  {key:'goal', q:'Na czym Ci najbardziej zależy?', a:[['health','Zdrowie i nawyk'],['muscle','Mięśnie'],['strength','Siła'],['cardio','Kondycja']]},
  {key:'level', q:'Ile masz doświadczenia?', a:[['new','Dopiero zaczynam'],['mid','Ćwiczę od kilku miesięcy'],['pro','Ponad 2 lata']]},
  {key:'focus', multi:true, q:'Które partie chcesz rozwijać mocniej? Możesz wybrać kilka albo żadnej.', a:['nogi','klatka','plecy','barki','biceps','triceps','brzuch'].map(k=>[k,GROUPS[k]])},
  {key:'weekdays', multi:true, min:1, max:6, q:'W które dni chcesz ćwiczyć? Zostaw przynajmniej jeden dzień wolny.', a:DAYS.map((d,i)=>[i,d])},
  {key:'split', q:'Jak podzielić treningi siłowe?', a:[['auto','Dobierz za mnie'],['full','Całe ciało'],['ul','Góra / dół'],['ppl','Pchanie / ciągnięcie / nogi']]},
  {key:'time', q:'Ile czasu na część siłową? Kardio liczę osobno.', a:TIMES.map(t=>[t,t+' min'])},
  {key:'cardio', multi:true, q:'Jakie kardio lubisz? Możesz wybrać kilka. Bez zaznaczenia ułożę plan bez kardio.', a:CARDIO.map((n,i)=>[n,CARDIO_SHORT[i]])},
  {key:'cardioMin', q:'Ile minut kardio naraz?', a:CARDIO_MIN.map(t=>[t,t+' min']), when:a=>a.cardio.length},
  {key:'cardioWhen', q:'Kiedy chcesz robić kardio?', a:[['before','Przed siłowym'],['after','Po siłowym'],['split','Pół przed, pół po'],['separate','W osobne dni']], when:a=>a.cardio.length},
  {key:'equip', q:'Jaki masz sprzęt?', a:[['all','Pełna siłownia'],['m','Wolę maszyny'],['w','Wolne ciężary'],['db','Tylko hantle']]},
  {key:'favorites', favorites:true, q:'Co lubisz robić? Wskaż ćwiczenia, które koniecznie mają być w planie.'},
  {key:'avoid', multi:true, text:true, q:'Czy coś mam oszczędzać? Zaznacz albo opisz własnymi słowami.', a:[['kolana','Kolana'],['plecy','Plecy'],['barki','Barki']]}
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
  fly:['Rozpiętki na maszynie Butterfly','Rozpiętki z hantlami na ławce płaskiej','Rozpiętki z hantlami na ławce płaskiej'],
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
  full:[['Całe ciało A',['squat','chest','pull','hinge','press','core','biceps','triceps','calf','glute']],
        ['Całe ciało B',['hinge','incline','row','squat','side','biceps','core','curl','rear','triceps']],
        ['Całe ciało C',['glute','press','pull','lunge','chest','triceps','core','row','fly','calf']]],
  ul:[['Góra A',['chest','pull','press','row','triceps','biceps','side','incline','rear','core']],
      ['Dół A',['squat','hinge','lunge','calf','core','glute','curl']],
      ['Góra B',['incline','row','side','pull','fly','rear','biceps','triceps','chest','core']],
      ['Dół B',['glute','squat','curl','lunge','calf','core','hinge']]],
  ppl:[['Pchanie',['chest','press','incline','side','triceps','fly','core']],
       ['Ciągnięcie',['pull','row','rear','biceps','hinge','core']],
       ['Nogi',['squat','hinge','lunge','curl','calf','glute','core']]]
};
const SLOT_GROUP = {squat:'nogi',squatPro:'nogi',hinge:'nogi',lunge:'nogi',glute:'nogi',curl:'nogi',calf:'nogi',chest:'klatka',incline:'klatka',fly:'klatka',pull:'plecy',row:'plecy',press:'barki',side:'barki',rear:'barki',biceps:'biceps',triceps:'triceps',core:'brzuch'};
const BLOCKED = {kolana:/przysiad|wykrok|step-up|wchodzenie|leg press|prostowanie (nóg|jednej)|wyciskanie nóg/i,
  plecy:/martwy|dzień dobry|w opadzie|przysiad ze sztangą|brzuszki|rosyjskie|swing|wioślarz/i,
  barki:/nad głowę|żołnierskie|wznosy|wzdłuż tułowia|dipy|pompki|zza karku|arnold/i};
const NOTE_WORDS = {kolana:/kolan/, plecy:/plec|kregoslup|ledzw/, barki:/bark|rami/};

const dayGroups = title => /Góra/.test(title) ? ['klatka','plecy','barki','biceps','triceps','brzuch'] : /Dół|Nogi/.test(title) ? ['nogi','brzuch']
  : /Pchanie/.test(title) ? ['klatka','barki','triceps','brzuch'] : /Ciągnięcie/.test(title) ? ['plecy','biceps','brzuch'] : Object.keys(GROUPS);

/* Szacunek minut: serie × (praca + przerwa) + przygotowanie stanowiska. */
const REST = {health:1, muscle:1.5, strength:3, cardio:0.75};
const exMinutes = (sets, goal) => sets*(0.7 + REST[goal]) + 1;
const dayTime = (day, goal) => ({
  lift: Math.round(day.items.filter(i=>i.type==='strength').reduce((a,i)=>a+exMinutes(i.sets,goal),0)),
  cardio: day.items.filter(i=>i.type!=='strength').reduce((a,i)=>a+i.min,0)
});

function buildPlan(a) {
  const note = fold(a.note||'');
  const avoid = Object.keys(BLOCKED).filter(k => (a.avoid||[]).includes(k) || NOTE_WORDS[k].test(note));
  const young = !!user.birthYear && new Date().getFullYear() - user.birthYear < 18;
  const col = a.equip === 'm' ? 0 : a.equip === 'w' ? 1 : a.equip === 'db' ? 2 : a.level === 'new' ? 0 : 1;
  let [sets, reps] = {health:[2,12], muscle:[3,10], strength:[4,6], cardio:[2,15]}[a.goal];
  if (a.level === 'new') sets = Math.min(sets, 3);
  if (a.level === 'new' || young) reps = Math.max(reps, 8);
  if (a.time <= 10) sets = 2;
  const cap = a.level === 'new' ? 8 : 10;
  if (a.level !== 'new' && a.time / exMinutes(sets, a.goal) > cap + 0.5) sets++;   // długi trening: dokładamy serię
  const count = Math.max(1, Math.min(cap, Math.round(a.time / exMinutes(sets, a.goal))));
  const find = prefix => LIBRARY.find(x => x[0].startsWith(prefix))?.[0];
  const allowed = n => n && !avoid.some(k => BLOCKED[k].test(n));

  const days = [...a.weekdays].sort((x,y)=>x-y);
  const split = a.split !== 'auto' ? a.split : days.length >= 4 ? 'ul' : 'full';
  const templates = DAYSETS[split];
  const favorites = [...(a.favorites||[])];

  const strengthDay = ([title, slots], index) => {
    const items = [];
    const add = name => { if (items.length < count && name && !items.some(i => i.name === name)) items.push({name, type:'strength', sets, reps}); };
    // 1) ulubione pasujące do tego dnia (każde co najmniej raz)
    const groups = dayGroups(title);
    favorites.filter(n => groups.includes(groupOf(n)) || groupOf(n) === 'cale' || groupOf(n) === 'przedramie')
      .filter((n,i,list) => split !== 'full' || favorites.indexOf(n) % days.length === index % days.length)
      .forEach(add);
    // 2) priorytetowe partie na początku listy
    const ordered = [...slots.filter(s => (a.focus||[]).includes(SLOT_GROUP[s])), ...slots.filter(s => !(a.focus||[]).includes(SLOT_GROUP[s]))];
    const head = slots.slice(0, 2);   // główne ruchy dnia zostają
    for (let slot of [...new Set([...(count > 3 ? head : []), ...ordered])]) {
      if (slot === 'squat' && a.level === 'pro') slot = 'squatPro';
      add([SLOTS[slot][col], ...(a.equip === 'db' ? [] : [SLOTS[slot][0], SLOTS[slot][1]])].map(find).find(n => allowed(n) && !items.some(i => i.name === n)));
    }
    return items;
  };
  const types = (a.cardio||[]).filter(allowed);
  const cardio = (i, min) => { const name = types[i % types.length]; return {name, type:LIB.get(name).type, min}; };
  const plan = {};
  days.forEach((d,i) => {
    const t = templates[i % templates.length];
    const items = strengthDay(t, i);
    if (types.length && a.cardioWhen === 'before') items.unshift(cardio(i, a.cardioMin));
    if (types.length && a.cardioWhen === 'after') items.push(cardio(i, a.cardioMin));
    if (types.length && a.cardioWhen === 'split') { const half = Math.ceil(a.cardioMin/2); items.unshift(cardio(i, half)); items.push(cardio(i+1, Math.max(1, a.cardioMin-half))); }
    plan[d] = {title:t[0], items};
  });
  if (types.length && a.cardioWhen === 'separate') {
    const free = [0,1,2,3,4,5,6].filter(d => !plan[d]).slice(0, Math.min(2, 6-days.length || 1));
    free.forEach((d,i) => plan[d] = {title:'Kardio', items:[cardio(i, a.cardioMin)]});
  }
  // ulubione, które nie zmieściły się nigdzie – dokładamy na koniec pierwszego dnia
  const used = new Set(Object.values(plan).flatMap(p => p.items.map(i => i.name)));
  for (const name of favorites) if (!used.has(name) && days.length) plan[days[0]].items.push({name, type:LIB.get(name)?.type || 'strength', sets, reps, min:a.cardioMin || 10});
  const warn = favorites.filter(n => !allowed(n));
  return {plan, avoid, young, sets, reps, warn, dropped:(a.cardio||[]).filter(n => !allowed(n))};
}

/* ---------- rozmowa ---------- */
const coach = {answers:{}, step:0, result:null};
const blankAnswers = () => ({focus:[], weekdays:[0,2,4], cardio:[], favorites:[], avoid:[], note:'', cardioMin:15, cardioWhen:'after'});
const say = (html, buttons='') => openSheet('Tosiek', `<div class="bubble">${html}</div><div class="choices">${buttons}</div>`, `<span class="mini">${TURTLE}</span>`);
const choice = (act, v, label) => `<button data-act="${act}" data-v="${esc(v)}">${label}</button>`;
const chipBtn = (act, v, label, on) => `<button class="chip ${on?'on':''}" aria-pressed="${!!on}" data-act="${act}" data-v="${esc(v)}">${label}</button>`;
const coachMenu = () => say(`Cześć${user ? ', '+esc(user.name) : ''}! Jestem Tosiek. Idę powoli, ale nie odpuszczam. W czym pomóc?`,
  (coach.result ? choice('cback','','👀 Wróć do ułożonego planu') : '') + choice('cstart','','📋 Ułóż mi plan') + choice('ctoday','','🗓️ Co dziś robić?') + choice('chelp','start','🌱 Jak zacząć?') + choice('chelp','rm','🏋️ Co to jest 1RM?') + choice('chelp','weight','⚖️ Jaki ciężar wybrać?') + choice('chelp','warm','🔥 Jak się rozgrzać?') + choice('chelp','rest','😴 Ile odpoczywać?') + choice('cmotivate','','💪 Zmotywuj mnie'));
const HELP = {
  start:'Zacznij od 2–3 spokojnych treningów w tygodniu. Rozgrzewka 5–10 minut, potem kilka ćwiczeń z lekkim ciężarem. Ucz się ruchu, a ciężar przyjdzie sam. Jeśli coś boli ostro, przerwij.',
  rm:'1RM to największy ciężar, jaki podniesiesz raz z dobrą techniką. Liczę go z Twoich serii, więc nie musisz ryzykować próby maksymalnej. Zobacz Postępy → Rekordy.',
  weight:'Wybierz taki, z którym po ostatnim powtórzeniu zostają Ci jeszcze 2–3 w zapasie. Gdy wszystkie serie wchodzą łatwo, dołóż najmniejszy możliwy krok.',
  warm:'5–10 minut lekkiego kardio, kilka krążeń stawów i 1–2 lekkie serie pierwszego ćwiczenia.',
  rest:'Między seriami siłowymi zwykle 1–3 minuty. Między treningami tych samych mięśni daj sobie przynajmniej dzień przerwy.'
};
const MOTIVATE = ['Nie musisz być szybki. Wystarczy, że przyjdziesz.','Pięć minut rozgrzewki to już start. Resztę zdecydujesz potem.','Porównuj się tylko ze sobą sprzed miesiąca.','Dzień odpoczynku też należy do planu.','Gorszy trening to nadal trening. Skorupa rośnie powoli!','Twoje przyszłe ja zaczyna się od dzisiejszej serii.','Technika najpierw, talerze potem.'];

const asked = () => QUESTIONS.filter(q => !q.when || q.when(coach.answers));
function ask() {
  const list = asked(), q = list[coach.step], a = coach.answers;
  const head = `<p class="muted small">Pytanie ${coach.step+1} z ${list.length}</p><div class="bar"><i style="width:${(coach.step+1)/list.length*100}%"></i></div><p>${q.q}</p>`;
  const back = coach.step ? '<button class="link" data-act="cprev">‹ Poprzednie pytanie</button>' : '';
  let body;
  if (q.favorites) body = `<div class="row wrap">${a.favorites.map(n=>chipBtn('cunfav', n, esc(n)+' ✕', true)).join('')}</div>${choice('cfav','','＋ Wybierz ćwiczenie')}<button class="primary" data-act="cnext">${a.favorites.length?'Dalej':'Pomiń'}</button>`;
  else if (q.multi) body = `<div class="row wrap">${q.a.map(([v,l])=>chipBtn('ctoggle', v, l, a[q.key].includes(v))).join('')}</div>
    ${q.text ? `<label>Własnymi słowami (np. „boli mnie lewe kolano”)<input id="cnote" maxlength="120" value="${esc(a.note)}"></label>` : ''}<button class="primary" data-act="cnext">Dalej</button>`;
  else body = `<div class="${q.a.length > 5 ? 'times' : 'choices'}">${q.a.map(([v,l]) => `<button class="${a[q.key]===v?'primary':''}" data-act="canswer" data-v="${esc(v)}">${l}</button>`).join('')}</div>`;
  say(head, body + back);
}
function advance() { if (++coach.step < asked().length) ask(); else { coach.result = buildPlan(coach.answers); showResult(); } }

function showResult() {
  const r = coach.result, a = coach.answers;
  const row = (i, d, j) => `<li class="item">${thumb(i.name, i.type)}<span class="grow">${esc(i.name)}
      <span class="row wrap edit">${i.type === 'strength'
        ? `<label>serie<input inputmode="numeric" data-res="sets" data-day="${d}" data-item="${j}" value="${i.sets}"></label><label>powt.<input inputmode="numeric" data-res="reps" data-day="${d}" data-item="${j}" value="${i.reps}"></label>`
        : `<label>minuty<input inputmode="numeric" data-res="min" data-day="${d}" data-item="${j}" value="${i.min}"></label>`}</span></span>
    <span class="tools"><button aria-label="Zamień ćwiczenie" data-act="rswap" data-day="${d}" data-item="${j}">⇄</button><button aria-label="Usuń ćwiczenie" data-act="rdel" data-day="${d}" data-item="${j}">✕</button></span></li>`;
  say(`<p><b>Twój plan.</b> Zmień, co chcesz, a potem zapisz.</p>
    <p class="small muted">Czas siłowy (kardio liczone osobno):</p><div class="row wrap">${TIMES.map(t=>chipBtn('rtime', t, t+' min', a.time===t)).join('')}</div>
    ${a.cardio.length ? `<p class="small muted">Minuty kardio:</p><div class="row wrap">${CARDIO_MIN.map(t=>chipBtn('rcardio', t, t+' min', a.cardioMin===t)).join('')}</div>` : ''}
    <p class="small muted">Zmiana czasu układa ćwiczenia od nowa.</p>
    ${r.avoid.length ? `<p class="small">Oszczędzam: ${r.avoid.join(', ')}. To prosty filtr, nie diagnoza. Przy bólu przerwij i idź do fizjoterapeuty lub lekarza.</p>` : ''}
    ${r.warn.length ? `<p class="small">Uwaga: wybrane przez Ciebie ćwiczenia mogą obciążać oszczędzane miejsce: ${r.warn.map(esc).join(', ')}.</p>` : ''}
    ${r.dropped.length ? `<p class="small">Pomijam kardio: ${r.dropped.map(esc).join(', ')}.</p>` : ''}
    ${r.young ? '<p class="small">Masz mniej niż 18 lat: ćwicz pod okiem trenera lub dorosłego i bez prób maksymalnych.</p>' : ''}
    ${a.level === 'new' && a.time > 60 ? '<p class="small">Na początek 45–60 minut w zupełności wystarczy. Możesz skrócić czas.</p>' : ''}`,
    Object.entries(r.plan).map(([d,p]) => { const t = dayTime(p, a.goal); return `<div class="card"><h3>${DAYS[d]}: ${esc(p.title)}</h3>
      <p class="small muted">siłowe ok. ${t.lift} min${t.cardio?`, kardio osobno ${t.cardio} min`:''}</p><ul>${p.items.map((i,j)=>row(i,d,j)).join('')}</ul>
      <button class="link" data-act="radd" data-day="${d}">＋ Dodaj ćwiczenie</button></div>`; }).join('')
    + '<button class="primary" data-act="csave">✅ Zapisz jako mój plan</button>' + choice('cstart','','Odpowiedz od nowa'));
}

const newItem = (name, type) => ({name, type, sets:coach.result.sets, reps:coach.result.reps, min:coach.answers.cardioMin || 10});
const keepScroll = fn => { const y = document.querySelector('.sheet-body').scrollTop; fn(); document.querySelector('.sheet-body').scrollTop = y; };
const coachActions = {
  coach: () => coachMenu(),
  cstart: () => { coach.answers = blankAnswers(); coach.step = 0; coach.result = null; ask(); },
  canswer: el => {
    const q = asked()[coach.step], v = el.dataset.v;
    coach.answers[q.key] = ['time','cardioMin'].includes(q.key) ? +v : v;
    if (q.key === 'health' && v === 'yes') return say('Dobrze, że mówisz. Zanim ułożę plan, porozmawiaj z lekarzem o tym, jaki wysiłek jest dla Ciebie bezpieczny. Przy bólu w klatce, duszności lub omdleniu przerwij i dzwoń pod 112.', choice('coach','','Wróć'));
    advance();
  },
  ctoggle: el => {
    const q = asked()[coach.step], list = coach.answers[q.key], v = q.key === 'weekdays' ? +el.dataset.v : el.dataset.v;
    if (q.key === 'avoid') coach.answers.note = document.getElementById('cnote').value;
    const i = list.indexOf(v);
    if (i >= 0) list.splice(i,1); else if (!q.max || list.length < q.max) list.push(v); else return toast('Zostaw jeden dzień na odpoczynek.');
    keepScroll(ask);
  },
  cnext: () => {
    const q = asked()[coach.step];
    if (q.min && coach.answers[q.key].length < q.min) return toast('Wybierz przynajmniej jeden dzień.');
    if (q.key === 'avoid') coach.answers.note = document.getElementById('cnote').value.trim();
    advance();
  },
  cprev: () => { coach.step--; ask(); },
  cfav: () => openPicker('Ulubione ćwiczenie', name => { if (LIB.has(name) && !coach.answers.favorites.includes(name)) coach.answers.favorites.push(name); ask(); }),
  cunfav: el => { coach.answers.favorites = coach.answers.favorites.filter(n => n !== el.dataset.v); ask(); },
  cback: () => showResult(),
  rtime: el => { coach.answers.time = +el.dataset.v; coach.result = buildPlan(coach.answers); keepScroll(showResult); },
  rcardio: el => { coach.answers.cardioMin = +el.dataset.v; coach.result = buildPlan(coach.answers); keepScroll(showResult); },
  rdel: el => { const p = coach.result.plan[el.dataset.day]; p.items.splice(+el.dataset.item,1); if (!p.items.length) delete coach.result.plan[el.dataset.day]; keepScroll(showResult); },
  rswap: el => { const {day, item} = el.dataset; openPicker('Zamień ćwiczenie', (name,type) => { coach.result.plan[day].items[item] = newItem(name,type); showResult(); });
    const g = groupOf(coach.result.plan[day].items[item].name); if (g) { pick.group = g; drawPicker(); } },
  radd: el => { const day = el.dataset.day; openPicker('Dodaj ćwiczenie', (name,type) => { coach.result.plan[day].items.push(newItem(name,type)); showResult(); }); },
  csave: () => {
    if (!Object.keys(coach.result.plan).length) return toast('Plan jest pusty.');
    if (Object.keys(data.plan).length && !confirm('Zastąpić obecny plan nowym?')) return;
    data.plan = coach.result.plan; user.goal = Object.keys(data.plan).length; saveUsers(); save(); coach.result = null; closeSheet(); go('plan'); toast('Plan zapisany. Powodzenia!'); checkMedals();
  },
  ctoday: () => { const p = data.plan[weekday(new Date())];
    say(data.draft ? 'Masz rozpoczęty trening. Dokończ go w zakładce Trening.' : p ? `Dziś w planie: <b>${esc(p.title)}</b>.<br>${p.items.map(i=>esc(i.name)).join(', ')}.` : 'Dziś nic nie ma w planie. Odpocznij albo przespaceruj się spokojnie.', choice('coach','','Wróć')); },
  chelp: el => say(HELP[el.dataset.v], choice('coach','','Wróć')),
  cmotivate: () => say(MOTIVATE[Math.floor(Math.random()*MOTIVATE.length)], choice('cmotivate','','Jeszcze raz') + choice('coach','','Wróć'))
};
