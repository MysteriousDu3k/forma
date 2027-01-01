/* Medale, pochwały, kalendarz i karta treningu do udostępnienia. */
const TIERS = ['🥉','🥈','🥇','🏆','💎','👑'];
const MEDALS = [
  ['count','Treningi',['Pierwszy krok','Rozkręcam się','Regularnie','Stały bywalec','Setka','Legenda'],[1,10,25,50,100,200],'treningów'],
  ['streak','Seria tygodni',['Dwa z rzędu','Miesiąc w rytmie','Dwa miesiące','Kwartał','Pół roku','Cały rok'],[2,4,8,12,26,52],'tygodni'],
  ['goals','Cele tygodnia',['Słowo dotrzymane','Miesiąc celów','Niezawodność','Żelazna dyscyplina'],[1,4,12,26],'tygodni z celem'],
  ['volume','Ciężar łącznie',['Pierwsza tona','Dziesięć ton','Pięćdziesiąt ton','Sto ton','Pół tysiąca ton'],[1000,10000,50000,100000,500000],'kg'],
  ['km','Dystans',['Pierwsze 5 km','Maraton','Setka kilometrów','Pół tysiąca','Tysiąc'],[5,42,100,500,1000],'km'],
  ['cardio','Kardio',['Godzina w ruchu','Pięć godzin','Dwadzieścia godzin','Pięćdziesiąt godzin'],[60,300,1200,3000],'minut'],
  ['prs','Rekordy',['Nowy rekord','Łowca rekordów','Rekordzista','Nie do zatrzymania'],[1,10,25,50],'rekordów'],
  ['variety','Różnorodność',['Ciekawość','Odkrywca','Znawca siłowni'],[5,20,50],'różnych ćwiczeń'],
  ['body','Pomiary',['Punkt startu','Śledzę trend','Kronikarz'],[1,5,20],'pomiarów']
];
function medalValues() {
  const t = totals(data.workouts), perWeek = {};
  for (const w of data.workouts) { const k = iso(weekStart(parseDay(w.date))); perWeek[k] = (perWeek[k]||0)+1; }
  const ordered = data.workouts.slice().sort((a,b)=>a.date.localeCompare(b.date));
  return {count:t.count, volume:t.volume, km:t.km, cardio:t.cardioMin, streak:streak(data.workouts),
    goals:Object.values(perWeek).filter(n => n >= (user.goal||3)).length,
    prs:ordered.reduce((a,w,i) => a + records(w, ordered.slice(0,i)).length, 0),
    variety:new Set(data.workouts.flatMap(w => w.exercises.map(e=>e.name))).size, body:data.body.length};
}
const medalList = () => { const v = medalValues(); return MEDALS.flatMap(([key,cat,names,needs,unit]) => names.map((name,i) => ({id:key+needs[i], cat, name, need:needs[i], have:v[key], unit, icon:TIERS[i]}))); };

/* Zdobyty medal zostaje na zawsze (np. po zakończeniu serii). */
function checkMedals(silent) {
  data.medals ||= {};
  const fresh = medalList().filter(m => m.have >= m.need && !data.medals[m.id]);
  if (!fresh.length) return;
  for (const m of fresh) data.medals[m.id] = iso(new Date());
  save();
  if (!silent) openSheet(fresh.length > 1 ? 'Nowe medale!' : 'Nowy medal!', `<div class="party">${fresh.map(m=>`<div class="card"><b class="huge">${m.icon}</b><h3>${m.name}</h3><p class="muted small">${m.cat}: ${fmt(m.need)} ${m.unit}</p></div>`).join('')}</div><button class="primary big" data-act="close">Super!</button>`, `<span class="mini">${TURTLE}</span>`);
}
function medalsView() {
  const all = medalList(), got = m => data.medals?.[m.id] || m.have >= m.need;
  return `<p class="muted">Masz ${all.filter(got).length} z ${all.length} medali.</p>
  ${MEDALS.map(([,cat]) => `<h2>${cat}</h2><div class="grid">${all.filter(m=>m.cat===cat).map(m => `<div class="stat medal ${got(m)?'got':''}"><b>${got(m)?m.icon:'🔒'}</b><h3>${m.name}</h3><span>${got(m)?`${fmt(m.need)} ${m.unit}`:`${fmt(Math.min(m.have,m.need))} / ${fmt(m.need)} ${m.unit}`}</span><div class="bar"><i style="width:${got(m)?100:Math.min(100,m.have/m.need*100)}%"></i></div></div>`).join('')}</div>`).join('')}`;
}

const PRAISE = ['Świetna robota! Przyjść i zrobić swoje to najtrudniejsza część.','Tak się buduje formę: trening po treningu.','Możesz być z siebie dumny/a.','Kolejna cegiełka dołożona.','Tosiek bije brawo wszystkimi łapami. 🐢','Dobra decyzja, dobry trening.','Dzisiejszy wysiłek zostaje z Tobą.','Konsekwencja robi różnicę, a Ty ją właśnie pokazujesz.'];
function praise(w, prs) {
  const index = data.workouts.indexOf(w), before = data.workouts[index-1];
  if (prs.length) return `Rekordy: ${prs.length}! Widać, że praca się opłaca. 🏆`;
  if (before && (parseDay(w.date) - parseDay(before.date))/DAY >= 10) return 'Wielki powrót! Wrócić po przerwie to prawdziwa siła. 👏';
  const week = data.workouts.filter(x => inRange(x, periodRange('week',0,parseDay(w.date)))).length;
  if (week === (user.goal||3)) return 'Cel tygodnia zdobyty! 🎯 Brawo za słowność.';
  return PRAISE[[...w.id].reduce((a,c)=>a+c.charCodeAt(0),0) % PRAISE.length];
}

let calOffset = 0, calDay = '';
function calendarView() {
  const [from, to] = periodRange('month', calOffset), days = Math.round((to-from)/DAY), today = iso(new Date());
  const cells = Array.from({length:weekday(from)}, ()=>'<span></span>').concat(Array.from({length:days}, (_,i) => {
    const key = iso(addDays(from,i)), n = data.workouts.filter(w=>w.date===key).length;
    return `<button class="${n?'done':''} ${key===today?'today':''} ${key===calDay?'sel':''}" data-act="calday" data-v="${key}" aria-label="${dateText(key)}, treningów: ${n}">${i+1}</button>`;
  }));
  const list = data.workouts.filter(w=>w.date===calDay);
  return `<div class="row between" style="margin-top:14px"><button aria-label="Poprzedni miesiąc" data-act="calshift" data-v="-1">‹</button><b>${from.toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</b><button aria-label="Następny miesiąc" data-act="calshift" data-v="1" ${calOffset>=0?'disabled':''}>›</button></div>
  <div class="card"><div class="cal">${DAYS.map(d=>`<span class="muted small">${d}</span>`).join('')}${cells.join('')}</div></div>
  ${calDay ? `<div class="card"><h3>${dateText(calDay)}</h3>${list.length ? `<ul>${list.map(w=>`<li class="item"><span class="grow">${esc(w.title)}<br><span class="muted small">${fmt(w.minutes)} min</span></span><button data-act="show" data-id="${esc(w.id)}">Zobacz</button></li>`).join('')}</ul>` : '<p class="muted small">Dzień bez treningu.</p>'}</div>` : '<p class="muted small" style="margin-top:10px">Stuknij dzień, żeby zobaczyć treningi.</p>'}`;
}

async function shareCard(id) {
  const w = data.workouts.find(x=>x.id===id); if (!w) return;
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement), color = n => css.getPropertyValue(n).trim();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d'), t = totals([w]);
  g.fillStyle = color('--bg'); g.fillRect(0,0,1080,1350);
  const text = (s, y, size, fill, weight=400) => { g.font = `${weight} ${size}px Lexend, sans-serif`; g.fillStyle = fill; g.fillText(s, 80, y, 920); };
  text('Forma', 130, 44, color('--accent'), 700);
  text(w.title, 250, 72, color('--ink'), 700);
  text(dateText(w.date,{day:'numeric',month:'long',year:'numeric'}), 320, 40, color('--muted'));
  const stats = [[fmt(w.minutes),'minut'], t.volume && [fmt(t.volume),'kg objętości'], t.sets && [fmt(t.sets),'serii'], t.km && [fmt(t.km,2),'km'], w.kcal && ['~'+fmt(w.kcal),'kcal']].filter(Boolean);
  stats.forEach(([v,l],i) => { const y = 480 + i*150; text(v, y, 96, color('--accent'), 700); text(l, y+46, 34, color('--muted')); });
  text('Zrobione! 💪', 1270, 56, color('--ink'), 600);
  const blob = await new Promise(r => c.toBlob(r,'image/png'));
  const file = new File([blob], `forma-${w.date}.png`, {type:'image/png'});
  if (navigator.canShare?.({files:[file]})) { try { await navigator.share({files:[file]}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
  toast('Obrazek zapisany w pobranych.');
}
