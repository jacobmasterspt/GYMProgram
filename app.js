// =============================================================
//  APP LOGIC — UI, state, logging, sheet sync
// =============================================================

const LS_KEY = 'fb_tn_trainer_v1';

const defaultState = {
  startDate: null,                 // ISO date when W1 starts
  daysPerWeek: 4,                  // 4 or 5
  currentWeek: 1,                  // 1..6
  splitOrder: WEEKLY_SPLIT_4.slice(), // user can reorder
  history: {},                     // {exerciseId: [weekNumbers used]}
  log: [],                         // [{date, week, day, exerciseId, exerciseName, setIdx, reps, weight, rir, note}]
  settings: {
    equipAvailable: ['barbell','dumbbell','kettlebell','cable','machine','bodyweight','band','medball','smith','park'],
    kneeSafeOnly: true,
    ankleSafeOnly: false,
    favorites: [],                 // exercise ids
    weightUnit: 'kg',
    sheetWebAppUrl: '',            // user pastes their Apps Script /exec URL
    syncOnLog: true,
    stylePref: 'mixed',            // 'mixed' | 'calisthenics' | 'barbell'
    anchors: {},                   // { [slotId]: exerciseId } — pinned exercises
  },
  currentSession: null,            // {day, week, slots: [{...with sets array}]}
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return JSON.parse(JSON.stringify(defaultState));
    const parsed = JSON.parse(raw);
    // merge defaults for any missing keys
    return Object.assign({}, JSON.parse(JSON.stringify(defaultState)), parsed,
      { settings: Object.assign({}, defaultState.settings, parsed.settings || {}) });
  } catch (e) {
    return JSON.parse(JSON.stringify(defaultState));
  }
}
function saveState() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

// Apply user favorites onto the exercise pool
function applyFavorites() {
  for (const ex of EXERCISES) {
    ex.fav = state.settings.favorites.includes(ex.id);
  }
}

// =============================================================
//  ROUTING — simple hash-based
// =============================================================
function go(view) { location.hash = '#/' + view; render(); }
function currentView() {
  const h = location.hash.replace(/^#\//,'');
  return h || 'home';
}
window.addEventListener('hashchange', render);

// =============================================================
//  SESSION FLOW
// =============================================================
function pickToday() {
  // Suggest the next day in the split based on what was last logged
  const split = state.daysPerWeek === 5 ? WEEKLY_SPLIT_5 : WEEKLY_SPLIT_4;
  if (!state.log.length) return split[0];
  const lastLog = state.log[state.log.length - 1];
  const lastIdx = split.indexOf(lastLog.day);
  return split[(lastIdx + 1) % split.length];
}

function startSession(dayCode, weekNum) {
  applyFavorites();
  // Pass log so the recommender can read history
  const session = buildSession(dayCode, weekNum, state.history, state.settings, state.log);
  // Pre-fill the first set's weight/reps with the recommendation
  session.slots = session.slots.map(s => ({
    ...s,
    setLogs: Array.from({length: s.sets}, (_, i) => ({
      reps: i === 0 && s.recommendation && s.recommendation.reps ? String(s.recommendation.reps) : '',
      weight: i === 0 && s.recommendation && s.recommendation.weight != null ? String(s.recommendation.weight) : '',
      rir: '', done: false, note: ''
    })),
  }));
  state.currentSession = session;
  saveState();
  go('session');
}

function logSet(slotIdx, setIdx) {
  const sess = state.currentSession;
  const slot = sess.slots[slotIdx];
  const set = slot.setLogs[setIdx];
  set.done = true;
  const entry = {
    date: new Date().toISOString(),
    week: sess.week,
    weekLabel: WEEKS[sess.week].label,
    day: sess.day,
    slot: slot.label,
    exerciseId: slot.exercise.id,
    exerciseName: slot.exercise.name,
    setIdx: setIdx + 1,
    totalSets: slot.sets,
    reps: set.reps,
    weight: set.weight,
    unit: state.settings.weightUnit,
    rir: set.rir,
    targetRepRange: slot.repRange,
    targetRir: slot.rir,
    note: set.note || '',
  };
  state.log.push(entry);
  if (!state.history[slot.exercise.id]) state.history[slot.exercise.id] = [];
  if (!state.history[slot.exercise.id].includes(sess.week)) state.history[slot.exercise.id].push(sess.week);
  saveState();
  if (state.settings.sheetWebAppUrl && state.settings.syncOnLog) {
    syncEntries([entry]).catch(() => {}); // fire-and-forget
  }
  render();
}

async function syncEntries(entries) {
  if (!state.settings.sheetWebAppUrl) return { ok: false, reason: 'no-url' };
  try {
    const res = await fetch(state.settings.sheetWebAppUrl, {
      method: 'POST',
      mode: 'no-cors',                       // Apps Script web apps usually don't return CORS headers
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ entries }),
    });
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { ok: false, reason: String(e) };
  }
}

function finishSession() {
  // Mark exercises used this week
  for (const s of state.currentSession.slots) {
    if (!state.history[s.exercise.id]) state.history[s.exercise.id] = [];
    if (!state.history[s.exercise.id].includes(state.currentSession.week)) {
      state.history[s.exercise.id].push(state.currentSession.week);
    }
  }
  state.currentSession = null;
  saveState();
  go('home');
}

function advanceWeek() {
  if (state.currentWeek < 6) state.currentWeek += 1;
  else state.currentWeek = 1;
  saveState();
  render();
}

function resetMesocycle() {
  if (!confirm('Reset to Week 1 and clear rotation history (logs are kept)?')) return;
  state.currentWeek = 1;
  state.history = {};
  state.startDate = new Date().toISOString().slice(0,10);
  saveState();
  render();
}

function exportCSV() {
  const headers = ['date','week','weekLabel','day','slot','exerciseId','exerciseName','setIdx','totalSets','reps','weight','unit','rir','targetRepRange','targetRir','note'];
  const rows = [headers.join(',')];
  for (const e of state.log) {
    rows.push(headers.map(h => JSON.stringify(e[h] == null ? '' : e[h])).join(','));
  }
  const blob = new Blob([rows.join('\n')], {type: 'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `training-log-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function bulkResyncAll() {
  if (!state.settings.sheetWebAppUrl) { alert('Paste your Apps Script Web App URL in Settings first.'); return; }
  if (!state.log.length) { alert('Nothing to sync.'); return; }
  const r = await syncEntries(state.log);
  alert(r.ok ? `Sent ${state.log.length} rows to your sheet.` : 'Sync failed: ' + (r.reason||'unknown'));
}

// =============================================================
//  RENDER
// =============================================================
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    if (k === 'class') el.className = attrs[k];
    else if (k.startsWith('on') && typeof attrs[k] === 'function') el.addEventListener(k.slice(2), attrs[k]);
    else if (k === 'html') el.innerHTML = attrs[k];
    else el.setAttribute(k, attrs[k]);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
  }
  return el;
}

function render() {
  const root = document.getElementById('app');
  root.innerHTML = '';
  root.appendChild(renderHeader());
  const view = currentView();
  let body;
  switch (view) {
    case 'session':   body = renderSession(); break;
    case 'history':   body = renderHistory(); break;
    case 'program':   body = renderProgram(); break;
    case 'settings':  body = renderSettings(); break;
    case 'home':
    default:          body = renderHome();
  }
  root.appendChild(body);
}

function renderHeader() {
  const split = state.daysPerWeek === 5 ? WEEKLY_SPLIT_5 : WEEKLY_SPLIT_4;
  return h('header', {class:'topbar'},
    h('div', {class:'brand'},
      h('div', {class:'brand-mark'}, 'FT'),
      h('div', null,
        h('div', {class:'brand-name'}, 'Football + Tennis Trainer'),
        h('div', {class:'brand-sub'}, `Week ${state.currentWeek} · ${WEEKS[state.currentWeek].label} · RIR ${WEEKS[state.currentWeek].rir}`)
      )
    ),
    h('nav', {class:'tabs'},
      tab('home','Today'),
      tab('program','Program'),
      tab('history','History'),
      tab('settings','Settings'),
    )
  );
}
function tab(view, label) {
  const cur = currentView() === view;
  return h('a', {href:'#/'+view, class:'tab' + (cur?' active':'')}, label);
}

function renderHome() {
  const today = pickToday();
  const split = state.daysPerWeek === 5 ? WEEKLY_SPLIT_5 : WEEKLY_SPLIT_4;
  return h('section', {class:'view'},
    h('div', {class:'card hero'},
      h('div', {class:'hero-week'}, `WEEK ${state.currentWeek} of 6`),
      h('h1', {class:'hero-title'}, WEEKS[state.currentWeek].label),
      h('p', {class:'hero-note'}, WEEKS[state.currentWeek].note),
      h('div', {class:'rir-pill'}, `Target RIR ${WEEKS[state.currentWeek].rir} · Load mod ${(WEEKS[state.currentWeek].loadMod*100>=0?'+':'')}${(WEEKS[state.currentWeek].loadMod*100).toFixed(1)}%`),
    ),
    h('div', {class:'card'},
      h('h2', null, 'Today’s suggested session'),
      h('p', {class:'muted'}, `Based on what you last logged. Tap a day to start.`),
      h('div', {class:'day-grid'},
        ...split.map(code => {
          const t = DAY_TEMPLATES[code];
          const isSuggested = code === today;
          return h('button', {class:'day-card' + (isSuggested?' suggested':''), onclick: () => startSession(code, state.currentWeek)},
            h('div', {class:'day-code'}, code),
            h('div', {class:'day-name'}, t.name.replace(/—.*/,'').trim()),
            h('div', {class:'day-focus'}, t.focus),
            isSuggested ? h('div', {class:'badge'}, 'Next up') : null,
          );
        })
      )
    ),
    h('div', {class:'card'},
      h('h2', null, 'Mesocycle controls'),
      h('div', {class:'row gap'},
        h('button', {class:'btn', onclick: advanceWeek}, 'Advance to next week →'),
        h('button', {class:'btn ghost', onclick: resetMesocycle}, 'Start new 6-week block'),
      ),
      h('p', {class:'muted small'}, 'Advance after you finish all of this week’s planned days. Reset to wipe rotation history and start fresh.')
    ),
  );
}

function renderProgram() {
  return h('section', {class:'view'},
    h('div', {class:'card'},
      h('h2', null, '6-Week Mesocycle'),
      h('table', {class:'week-table'},
        h('thead', null,
          h('tr', null,
            h('th',null,'Week'),h('th',null,'Phase'),h('th',null,'RIR'),h('th',null,'Sets mod'),h('th',null,'Load mod'),h('th',null,'Note')
          )
        ),
        h('tbody', null,
          ...Object.entries(WEEKS).map(([wk, cfg]) =>
            h('tr', {class: Number(wk) === state.currentWeek ? 'active-row' : ''},
              h('td',null,'W'+wk),
              h('td',null,cfg.label),
              h('td',null,String(cfg.rir)),
              h('td',null,(cfg.setMod>=0?'+':'')+cfg.setMod),
              h('td',null,(cfg.loadMod*100>=0?'+':'')+(cfg.loadMod*100).toFixed(1)+'%'),
              h('td',null,cfg.note),
            )
          )
        )
      )
    ),
    h('div', {class:'card'},
      h('h2', null, 'Weekly split'),
      h('p', {class:'muted'}, `You're set to ${state.daysPerWeek} days/week. Swap order in Settings.`),
      ...((state.daysPerWeek===5?WEEKLY_SPLIT_5:WEEKLY_SPLIT_4).map(code => {
        const t = DAY_TEMPLATES[code];
        return h('div', {class:'day-block'},
          h('h3', null, `${code} — ${t.name}`),
          h('p', {class:'muted small'}, t.focus),
          h('ul', null,
            ...t.slots.map(s => h('li', null,
              h('strong', null, s.label + ': '),
              `${s.baseSets} × ${s.repRange} @ tempo ${s.tempo}, rest ${s.rest}`,
              s.biasNote ? h('div', {class:'muted small'}, '→ ' + s.biasNote) : null
            ))
          )
        );
      }))
    )
  );
}

function renderSession() {
  const sess = state.currentSession;
  if (!sess) return h('section',{class:'view'}, h('div',{class:'card'}, 'No session in progress. Go ', h('a',{href:'#/home'}, 'Home'),'.'));
  return h('section', {class:'view'},
    h('div', {class:'card hero session-hero'},
      h('div', {class:'hero-week'}, `Week ${sess.week} · ${sess.weekLabel}`),
      h('h1', {class:'hero-title'}, `Day ${sess.day} — ${DAY_TEMPLATES[sess.day].name}`),
      h('p', {class:'hero-note'}, sess.weekNote),
    ),
    ...sess.slots.map((slot, slotIdx) => renderSlot(slot, slotIdx)),
    h('div', {class:'card row gap'},
      h('button', {class:'btn', onclick: finishSession}, '✓ Finish session'),
      h('button', {class:'btn ghost', onclick: () => { if (confirm('Discard this session?')) { state.currentSession=null; saveState(); go('home'); } }}, 'Discard'),
      state.settings.sheetWebAppUrl ? h('span',{class:'muted small'},'Sets auto-sync to your sheet.') : h('span',{class:'muted small'},'Local only — set up Google Sheet in Settings to sync.'),
    )
  );
}

function renderSlot(slot, slotIdx) {
  const rec = slot.recommendation;
  return h('div', {class:'card slot ' + 'pri-'+slot.priority},
    h('div', {class:'slot-head'},
      h('div', null,
        h('div', {class:'slot-label'},
          slot.label,
          slot.exercise._anchored ? h('span', {class:'anchor-badge', title:'Anchor — locked, won\'t rotate'}, '⚓ ANCHOR') : null
        ),
        h('h3', {class:'slot-ex'}, slot.exercise.name),
      ),
      h('div', {class:'slot-meta'},
        h('div', null, `${slot.sets} × ${slot.repRange}`),
        h('div', {class:'muted small'}, `Tempo ${slot.tempo} · Rest ${slot.rest} · RIR ${slot.rir}`),
      ),
    ),
    slot.biasNote ? h('div', {class:'note-tip'}, slot.biasNote) : null,
    rec && rec.weight != null ? h('div', {class:'rec-tip'},
      h('span', {class:'rec-arrow'}, rec.delta > 0 ? '↑' : (rec.delta < 0 ? '↓' : '→')),
      h('span', null,
        h('strong', null, `Try ${rec.weight} ${state.settings.weightUnit}`),
        ' · ', h('span', {class:'muted small'}, rec.rationale)
      )
    ) : (rec ? h('div', {class:'rec-tip muted small'}, rec.rationale) : null),
    h('div', {class:'set-grid'},
      h('div', {class:'set-header'}, 'Set'),
      h('div', {class:'set-header'}, `Wt (${state.settings.weightUnit})`),
      h('div', {class:'set-header'}, 'Reps'),
      h('div', {class:'set-header'}, 'RIR'),
      h('div', {class:'set-header'}, ''),
      ...slot.setLogs.flatMap((set, setIdx) => [
        h('div', {class:'set-cell idx'}, String(setIdx+1)),
        inputCell(set, 'weight'),
        inputCell(set, 'reps'),
        inputCell(set, 'rir'),
        h('button', {class:'mini-btn' + (set.done?' done':''), onclick: () => logSet(slotIdx, setIdx)}, set.done ? '✓' : 'Log'),
      ]),
    )
  );
}
function inputCell(set, key) {
  return h('input', {
    type:'number', step:'0.5', inputmode:'decimal', value: set[key],
    class:'set-input',
    oninput: (e) => { set[key] = e.target.value; saveState(); }
  });
}

function renderHistory() {
  const log = state.log.slice().reverse();
  return h('section',{class:'view'},
    h('div', {class:'card row gap'},
      h('button', {class:'btn', onclick: exportCSV}, 'Export CSV'),
      h('button', {class:'btn ghost', onclick: bulkResyncAll}, 'Resync all to Google Sheet'),
      h('span', {class:'muted small'}, `${state.log.length} entries logged.`),
    ),
    h('div', {class:'card'},
      h('h2', null, 'Last 50 sets'),
      log.length === 0 ? h('p', {class:'muted'}, 'No sets logged yet.') :
      h('table', {class:'history-table'},
        h('thead', null, h('tr',null,
          h('th',null,'Date'), h('th',null,'Wk'), h('th',null,'Day'), h('th',null,'Exercise'),
          h('th',null,'Set'), h('th',null,'Wt'), h('th',null,'Reps'), h('th',null,'RIR'),
        )),
        h('tbody', null,
          ...log.slice(0,50).map(e => h('tr',null,
            h('td',null, new Date(e.date).toLocaleString()),
            h('td',null, 'W'+e.week),
            h('td',null, e.day),
            h('td',null, e.exerciseName),
            h('td',null, `${e.setIdx}/${e.totalSets}`),
            h('td',null, e.weight ? `${e.weight} ${e.unit}` : ''),
            h('td',null, e.reps || ''),
            h('td',null, e.rir || ''),
          ))
        )
      )
    )
  );
}

function renderSettings() {
  const s = state.settings;
  return h('section', {class:'view'},
    h('div', {class:'card'},
      h('h2', null, 'Schedule'),
      h('label', {class:'field'},
        h('span',null,'Days per week'),
        select(['4','5'], String(state.daysPerWeek), v => { state.daysPerWeek = Number(v); state.splitOrder = (v==='5'?WEEKLY_SPLIT_5:WEEKLY_SPLIT_4).slice(); saveState(); render(); })
      ),
      h('label', {class:'field'},
        h('span',null,'Current week'),
        select(['1','2','3','4','5','6'], String(state.currentWeek), v => { state.currentWeek = Number(v); saveState(); render(); })
      ),
      h('label', {class:'field'},
        h('span',null,'Weight unit'),
        select(['kg','lb'], s.weightUnit, v => { s.weightUnit = v; saveState(); render(); })
      ),
      h('label', {class:'field'},
        h('span',null,'Upper-body style'),
        select(['mixed','calisthenics','barbell'], s.stylePref, v => { s.stylePref = v; saveState(); render(); })
      ),
      h('p', {class:'muted small'}, s.stylePref === 'calisthenics' ? 'Day B adds a Calisthenics Skill slot at the top (muscle-ups, levers, handstands) and biases push/pull selection toward ring + bodyweight work.' : s.stylePref === 'barbell' ? 'Rotation biased toward barbell variants where possible.' : 'Balanced mix of barbell, dumbbell, machine, and bodyweight.'),
    ),
    h('div', {class:'card'},
      h('h2', null, 'Anchor exercises (bedrocks)'),
      h('p', {class:'muted small'}, 'Pin specific exercises to specific slots and they\'ll show up every week instead of rotating. Great for lifts you want to track linear progression on (squat, bench, deadlift, pull-up, muscle-up, etc.). The recommender still works — you\'ll see clear week-over-week load progression.'),
      h('div', {class:'row gap', style:'margin: 8px 0 14px'},
        h('button', {class:'btn', onclick: () => { s.anchors = suggestedAnchors(s.stylePref); saveState(); render(); }}, `Use suggested anchors (${s.stylePref})`),
        h('button', {class:'btn ghost', onclick: () => { s.anchors = {}; saveState(); render(); }}, 'Clear all anchors'),
      ),
      ...renderAnchorSlots(s),
    ),
    h('div', {class:'card'},
      h('h2', null, 'Equipment available'),
      h('div', {class:'tag-grid'},
        ...['barbell','dumbbell','kettlebell','cable','machine','smith','bodyweight','band','medball','park'].map(eq =>
          h('label', {class:'tag-pill' + (s.equipAvailable.includes(eq)?' on':'')},
            h('input', {type:'checkbox', checked: s.equipAvailable.includes(eq) ? 'checked':null,
              onchange: (e) => { if (e.target.checked) s.equipAvailable.push(eq); else s.equipAvailable = s.equipAvailable.filter(x=>x!==eq); saveState(); render(); }}),
            eq
          )
        )
      )
    ),
    h('div', {class:'card'},
      h('h2', null, 'Safety filters'),
      checkboxRow('Knee-safe only (recommended post-ACL)', s.kneeSafeOnly, v => { s.kneeSafeOnly = v; saveState(); }),
      checkboxRow('Ankle-easy mode (skip high-impact plyos / sprints) — toggle on if right ankle is grumbling', s.ankleSafeOnly, v => { s.ankleSafeOnly = v; saveState(); }),
    ),
    h('div', {class:'card'},
      h('h2', null, 'Favorite exercises (rotation bias)'),
      h('p', {class:'muted small'}, 'Picked exercises are more likely to be chosen each week.'),
      h('div', {class:'fav-grid'},
        ...EXERCISES.map(ex =>
          h('label', {class:'tag-pill' + (s.favorites.includes(ex.id)?' on':'')},
            h('input', {type:'checkbox', checked: s.favorites.includes(ex.id) ? 'checked':null,
              onchange: (e) => { if (e.target.checked) s.favorites.push(ex.id); else s.favorites = s.favorites.filter(x=>x!==ex.id); saveState(); render(); }}),
            ex.name
          )
        )
      )
    ),
    h('div', {class:'card'},
      h('h2', null, 'Google Sheet sync'),
      h('p', {class:'muted small'}, 'Paste the Web App URL from your Apps Script deployment. See README.md for setup steps.'),
      h('label', {class:'field column'},
        h('span', null, 'Apps Script Web App URL'),
        h('input', {type:'url', value: s.sheetWebAppUrl, placeholder:'https://script.google.com/macros/s/.../exec',
          oninput: (e) => { s.sheetWebAppUrl = e.target.value.trim(); saveState(); }})
      ),
      checkboxRow('Auto-sync each set as I log it', s.syncOnLog, v => { s.syncOnLog = v; saveState(); }),
      h('div', {class:'row gap'},
        h('button', {class:'btn', onclick: async () => {
          if (!s.sheetWebAppUrl) { alert('Paste a URL first.'); return; }
          const test = [{date:new Date().toISOString(), week: state.currentWeek, weekLabel:'TEST', day:'TEST', slot:'connection-test', exerciseId:'test', exerciseName:'Connection Test', setIdx:1, totalSets:1, reps:'1', weight:'0', unit: s.weightUnit, rir:'9', targetRepRange:'-', targetRir:'-', note:'Sent from app to confirm sync works.'}];
          const r = await syncEntries(test);
          alert(r.ok ? 'Test row sent. Open your sheet to confirm.' : 'Failed: ' + (r.reason||'unknown'));
        }}, 'Send test row'),
        h('button', {class:'btn ghost', onclick: bulkResyncAll}, 'Resync all logged entries'),
      ),
    ),
    h('div', {class:'card danger'},
      h('h2', null, 'Reset'),
      h('button', {class:'btn ghost', onclick: () => { if (confirm('Reset everything (logs + history + settings)?')) { localStorage.removeItem(LS_KEY); state = loadState(); render(); }}}, 'Wipe everything (factory reset)'),
    ),
  );
}

function renderAnchorSlots(s) {
  const slots = allSlots();
  // Group by day
  const byDay = {};
  for (const sl of slots) {
    // Skip the calisthenics-only slot if not in calisthenics mode
    if (sl.calisthenicsOnly && s.stylePref !== 'calisthenics') continue;
    if (!byDay[sl.dayCode]) byDay[sl.dayCode] = { dayName: sl.dayName, slots: [] };
    byDay[sl.dayCode].slots.push(sl);
  }
  return Object.entries(byDay).map(([dc, info]) =>
    h('div', {class:'anchor-day-group'},
      h('h3', {class:'anchor-day-title'}, `${dc} — ${info.dayName}`),
      ...info.slots.map(sl => {
        const candidates = candidatesForSlot(sl, null);
        const cur = s.anchors[sl.id] || '';
        return h('div', {class:'anchor-row'},
          h('div', {class:'anchor-slot-label'},
            h('div', null, sl.label),
            h('div', {class:'muted small'}, `${sl.baseSets} × ${sl.repRange}`)
          ),
          h('select', {class:'anchor-select',
            onchange: (e) => {
              if (e.target.value) s.anchors[sl.id] = e.target.value;
              else delete s.anchors[sl.id];
              saveState(); render();
            }},
            (() => {
              const optRotate = h('option', {value:''}, '🔄 Rotate (default)');
              if (!cur) optRotate.setAttribute('selected','selected');
              const opts = [optRotate];
              for (const ex of candidates) {
                const o = h('option', {value: ex.id}, `⚓ ${ex.name}${ex.calisthenics ? ' (calisthenics)' : ''}`);
                if (cur === ex.id) o.setAttribute('selected','selected');
                opts.push(o);
              }
              return opts;
            })()
          )
        );
      })
    )
  );
}

function select(opts, val, onChange) {
  return h('select', {onchange: (e) => onChange(e.target.value)},
    ...opts.map(o => {
      const opt = h('option', {value: o}, o);
      if (o === val) opt.setAttribute('selected','selected');
      return opt;
    })
  );
}
function checkboxRow(label, val, onChange) {
  return h('label', {class:'check-row'},
    h('input', {type:'checkbox', checked: val ? 'checked':null, onchange: (e) => { onChange(e.target.checked); render(); }}),
    h('span', null, label),
  );
}

// boot
document.addEventListener('DOMContentLoaded', () => {
  if (!state.startDate) { state.startDate = new Date().toISOString().slice(0,10); saveState(); }
  render();
});
