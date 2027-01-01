/* Dane i obliczenia – bez zależności od interfejsu. */
const DAY = 864e5;
const DAYS = ['Pn','Wt','Śr','Cz','Pt','So','Nd'];

const EXERCISES = {
  'Bieżnia':'treadmill', 'Rowerek stacjonarny':'bike',
  'Przysiad ze sztangą':'strength', 'Wyciskanie leżąc':'strength', 'Martwy ciąg':'strength',
  'Wyciskanie nad głowę':'strength', 'Wiosłowanie hantlem':'strength', 'Ściąganie drążka':'strength',
  'Wypychanie nóg (suwnica)':'strength', 'Przysiad z hantlem (goblet)':'strength',
  'Wyciskanie hantli':'strength', 'Uginanie ramion':'strength', 'Prostowanie ramion':'strength',
  'Rumuński martwy ciąg':'strength', 'Wykroki':'strength'
};

const BEGINNER_PLAN = () => {
  const s = (name, sets, reps) => ({name, type:'strength', sets, reps});
  const c = (name, min) => ({name, type:EXERCISES[name], min});
  const A = {title:'Całe ciało A', items:[c('Bieżnia',8), s('Przysiad z hantlem (goblet)',3,10), s('Wyciskanie hantli',3,10), s('Wiosłowanie hantlem',3,10)]};
  const B = {title:'Kardio spokojne', items:[c('Rowerek stacjonarny',25), c('Bieżnia',10)]};
  const C = {title:'Całe ciało B', items:[c('Rowerek stacjonarny',8), s('Wypychanie nóg (suwnica)',3,10), s('Rumuński martwy ciąg',3,10), s('Ściąganie drążka',3,10), s('Wyciskanie nad głowę',2,10)]};
  return {0:A, 2:B, 4:C};
};

/* ---------- daty ---------- */
const pad = n => String(n).padStart(2,'0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseDay = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const weekday = d => (d.getDay()+6) % 7;               // 0 = poniedziałek
const addDays = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);
const weekStart = d => addDays(d, -weekday(d));
const periodRange = (kind, offset, now = new Date()) => {
  if (kind === 'week') { const a = addDays(weekStart(now), offset*7); return [a, addDays(a,7)]; }
  const a = new Date(now.getFullYear(), now.getMonth()+offset, 1);
  return [a, new Date(a.getFullYear(), a.getMonth()+1, 1)];
};
const inRange = (w,[a,b]) => { const d = parseDay(w.date); return d >= a && d < b; };

/* ---------- magazyn ---------- */
const store = {
  read(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem(key); } catch {} }
};
const emptyData = () => ({workouts:[], body:[], plan:{}, draft:null});

/* ---------- treningi ---------- */
const num = v => { const n = parseFloat(String(v ?? '').replace(',','.')); return Number.isFinite(n) && n > 0 ? n : 0; };
const doneSets = e => (e.sets||[]).filter(s => num(s.reps));
const volume = e => doneSets(e).reduce((a,s) => a + num(s.reps)*num(s.kg), 0);
const e1rm = s => num(s.kg) * (num(s.reps) > 1 ? 1 + num(s.reps)/30 : 1);   // wzór Epleya
const best1rm = e => Math.max(0, ...doneSets(e).filter(s => num(s.reps) <= 12).map(e1rm));
const speed = e => num(e.min) ? num(e.km) / (num(e.min)/60) : 0;
const isDone = e => e.type === 'strength' ? doneSets(e).length > 0 : num(e.min) > 0 || num(e.km) > 0 || num(e.kcal) > 0;

/* Szacunkowe kcal: bieżnia wg równań ACSM, reszta wg wartości MET. */
function calories(workout, kg) {
  kg = kg || 70;
  let total = 0, cardioMin = 0, strength = false;
  for (const e of workout.exercises) {
    const min = num(e.min);
    if (e.type !== 'strength' && num(e.kcal)) { total += num(e.kcal); cardioMin += min; continue; }   // wpisane ręcznie
    if (e.type === 'treadmill') {
      const v = speed(e) * 1000/60, g = Math.min(num(e.incline),20)/100;
      const vo2 = !v ? 3.5*4 : speed(e) < 8 ? 0.1*v + 1.8*v*g + 3.5 : 0.2*v + 0.9*v*g + 3.5;
      total += vo2*kg/1000*5*min; cardioMin += min;
    } else if (e.type === 'bike') {
      const met = {1:4, 2:6.8, 3:8.8}[e.effort || 2];
      total += met*3.5*kg/200*min; cardioMin += min;
    } else if (doneSets(e).length) strength = true;
  }
  if (strength) {
    const sets = workout.exercises.reduce((a,e) => a + doneSets(e).length, 0);
    const rest = Math.max(0, (workout.minutes||0) - cardioMin);
    total += 4*3.5*kg/200 * Math.min(rest, sets*4);
  }
  return Math.round(total);
}

function totals(list) {
  const t = {count:list.length, minutes:0, km:0, volume:0, sets:0, reps:0, kcal:0, cardioMin:0};
  for (const w of list) {
    t.minutes += w.minutes||0; t.kcal += w.kcal||0;
    for (const e of w.exercises) {
      if (e.type === 'strength') {
        t.volume += volume(e); t.sets += doneSets(e).length;
        t.reps += doneSets(e).reduce((a,s) => a+num(s.reps), 0);
      } else { t.km += num(e.km); t.cardioMin += num(e.min); }
    }
  }
  return t;
}

/* Rekordy pobite w treningu względem wcześniejszych (pierwszy raz się nie liczy). */
function records(workout, earlier) {
  const out = [];
  const measures = {strength:[['ciężar (kg)', e => Math.max(0,...doneSets(e).map(s=>num(s.kg)))], ['szacowany 1RM (kg)', best1rm]]};
  const cardio = [['dystans (km)', e => num(e.km)], ['czas (min)', e => num(e.min)]];
  for (const e of workout.exercises) {
    const past = earlier.flatMap(w => w.exercises).filter(x => x.name === e.name);
    if (!past.length) continue;
    for (const [label, f] of measures[e.type] || cardio) {
      const old = Math.max(0, ...past.map(f)), now = f(e);
      if (old > 0 && now > old + 0.01) out.push({name:e.name, label, value:Math.round(now*10)/10});
    }
  }
  return out;
}

/* Seria: kolejne tygodnie z co najmniej jednym treningiem (bieżący tydzień jej nie przerywa). */
function streak(workouts, now = new Date()) {
  const weeks = new Set(workouts.map(w => iso(weekStart(parseDay(w.date)))));
  let d = weekStart(now), n = weeks.has(iso(d)) ? 1 : 0;
  for (d = addDays(d,-7); weeks.has(iso(d)); d = addDays(d,-7)) n++;
  return n;
}

/* ---------- ciało ---------- */
function latest(body, key) {
  for (let i = body.length-1; i >= 0; i--) if (num(body[i][key])) return num(body[i][key]);
  return 0;
}

function bodyStats(user, body, now = new Date()) {
  const kg = latest(body,'weight'), cm = latest(body,'height') || num(user.height), m = cm/100;
  const waist = latest(body,'waist'), hips = latest(body,'hips'), neck = latest(body,'neck');
  const male = user.sex === 'm', female = user.sex === 'f';
  const age = user.birthYear ? now.getFullYear() - user.birthYear : 0;
  let fat = latest(body,'fat'), fatSource = fat ? 'z pomiaru' : '';
  if (!fat && cm && waist && neck) {                     // metoda obwodowa US Navy
    let f = 0;
    if (male && waist > neck) f = 495/(1.0324 - 0.19077*Math.log10(waist-neck) + 0.15456*Math.log10(cm)) - 450;
    if (female && hips && waist+hips > neck) f = 495/(1.29579 - 0.35004*Math.log10(waist+hips-neck) + 0.22100*Math.log10(cm)) - 450;
    if (f > 3 && f < 60) { fat = f; fatSource = 'szacunek z obwodów'; }
  }
  const adult = age >= 18;
  const bmi = adult && kg && m ? kg/(m*m) : 0;
  const lean = kg && fat ? kg*(1-fat/100) : 0;
  const bmr = adult && kg && cm && (male||female) ? 10*kg + 6.25*cm - 5*age + (male ? 5 : -161) : 0;
  const perWeek = user.goal || 3;
  return {kg, cm, adult, fat, fatSource, bmi, lean,
    fatKg: lean ? kg-lean : 0,
    ffmi: adult && lean && m ? lean/(m*m) : 0,
    bmr, tdee: bmr * (perWeek <= 1 ? 1.2 : perWeek <= 3 ? 1.375 : 1.55),
    whtr: adult && waist && cm ? waist/cm : 0,
    whr: adult && waist && hips ? waist/hips : 0};
}
