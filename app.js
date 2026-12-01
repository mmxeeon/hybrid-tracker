import {
  FUNDAMENTALS,
  DEFAULT_DAYS,
  RUNNING_WEEKS,
  RUNNING_ZONES,
  MOBILITY_ROUTINES,
  HYBRID_RULES
} from './data.js';

const STORAGE_KEY = 'hybrid_tracker_v1';
const TOTAL_WEEKS = 16;

const DAY_PILL_META = {
  lower_a: { short: 'LUN', focus: 'Squat' },
  upper_a: { short: 'MAR', focus: 'Panca + 🏃' },
  lower_b: { short: 'GIO', focus: 'Stacco' },
  upper_b: { short: 'SAB', focus: 'Military + 🏃' }
};

// ---------- Utilities ----------
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function parseNum(val) {
  if (val === null || val === undefined) return NaN;
  const normalized = String(val).trim().replace(',', '.');
  if (!normalized) return NaN;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

function roundTo2_5(val) {
  return Math.round(val / 2.5) * 2.5;
}

function formatNum(n) {
  if (!Number.isFinite(n)) return '';
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

function calcPace(minutes, km) {
  if (!Number.isFinite(minutes) || !Number.isFinite(km) || minutes <= 0 || km <= 0) return '—';
  const totalSec = Math.round((minutes * 60) / km);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')} /km`;
}

function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatRestLabel(sec) {
  const s = Number(sec) || 90;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m > 0 && r === 0) return `${m}'`;
  if (m > 0) return `${m}'${String(r).padStart(2, '0')}"`;
  return `${r}"`;
}

// ---------- State ----------
function defaultState() {
  return {
    version: 2,
    currentWeek: 1,
    currentDay: 'lower_a',
    currentTab: 'workout',
    theme: 'light',
    chartLift: 'squat',
    program: cloneDeep(DEFAULT_DAYS),
    logs: {},
    runLogs: {}
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const validTabs = ['workout', 'running', 'progress'];
    const tab = validTabs.includes(parsed.currentTab) ? parsed.currentTab : 'workout';
    return {
      ...base,
      ...parsed,
      currentTab: tab,
      theme: ['light', 'dark', 'system'].includes(parsed.theme) ? parsed.theme : 'light',
      program: Array.isArray(parsed.program) && parsed.program.length ? parsed.program : base.program,
      logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
      runLogs: parsed.runLogs && typeof parsed.runLogs === 'object' ? parsed.runLogs : {}
    };
  } catch {
    return defaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast('Spazio pieno: scarica un backup.');
  }
}

function getDayDef(dayId = state.currentDay) {
  return state.program.find((d) => d.id === dayId) || state.program[0];
}

function getWeekMeta(week = state.currentWeek) {
  return RUNNING_WEEKS.find((w) => w.week === Number(week)) || RUNNING_WEEKS[0];
}

function getDayLog(week = state.currentWeek, dayId = state.currentDay) {
  const wKey = String(week);
  if (!state.logs[wKey]) state.logs[wKey] = {};
  if (!state.logs[wKey][dayId]) {
    state.logs[wKey][dayId] = {
      exercises: {},
      mobility: {},
      elbowPain: 0,
      notes: ''
    };
  }
  const dayLog = state.logs[wKey][dayId];
  if (!dayLog.exercises) dayLog.exercises = {};
  if (!dayLog.mobility) dayLog.mobility = {};
  return dayLog;
}

function getExerciseSets(week, dayId, ex) {
  const dayLog = getDayLog(week, dayId);
  if (!Array.isArray(dayLog.exercises[ex.id]) || dayLog.exercises[ex.id].length === 0) {
    dayLog.exercises[ex.id] = Array.from({ length: Math.max(1, Number(ex.sets) || 3) }, () => ({
      weight: '',
      reps: '',
      done: false
    }));
  }
  return dayLog.exercises[ex.id];
}

function getRunLog(week, runKey) {
  const wKey = String(week);
  if (!state.runLogs[wKey]) state.runLogs[wKey] = {};
  if (!state.runLogs[wKey][runKey]) {
    state.runLogs[wKey][runKey] = {
      done: false,
      minutes: '',
      km: '',
      notes: '',
      customPlan: ''
    };
  }
  return state.runLogs[wKey][runKey];
}

// ---------- Theme ----------
function applyTheme() {
  const root = document.documentElement;
  if (state.theme === 'dark' || state.theme === 'light') {
    root.setAttribute('data-theme', state.theme);
  } else {
    root.removeAttribute('data-theme');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const isDark =
      state.theme === 'dark' ||
      (state.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    metaTheme.setAttribute('content', isDark ? '#0e131d' : '#f4f6fb');
  }

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeChoice === state.theme);
  });
}

// ---------- Toast ----------
let toastTimeout = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    el.hidden = true;
  }, 2400);
}

// ---------- Simple Floating Timer ----------
const timerState = {
  active: false,
  label: 'Recupero',
  remainingSec: 0,
  endAtMs: 0,
  intervalId: null
};

function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      [587.33, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.14);
        osc.stop(ctx.currentTime + idx * 0.14 + 0.35);
      });
    }
  } catch {
    // Ignore audio error
  }
  if (navigator.vibrate) {
    navigator.vibrate([120, 80, 120]);
  }
}

function updateTimerUI() {
  const bar = document.getElementById('timer-bar');
  const labelEl = document.getElementById('timer-label');
  const clockEl = document.getElementById('timer-clock');
  if (!bar) return;

  if (!timerState.active) {
    bar.hidden = true;
    return;
  }

  bar.hidden = false;
  labelEl.textContent = timerState.label;
  clockEl.textContent = formatClock(timerState.remainingSec);
}

function tickTimer() {
  if (!timerState.active) return;
  const rem = Math.ceil((timerState.endAtMs - Date.now()) / 1000);
  if (rem <= 0) {
    timerState.remainingSec = 0;
    timerState.active = false;
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
    updateTimerUI();
    playChime();
    showToast('Recupero finito! Tocca alla prossima serie.');
  } else {
    timerState.remainingSec = rem;
    updateTimerUI();
  }
}

function startTimer(seconds, label = 'Recupero') {
  const sec = Math.max(5, Number(seconds) || 90);
  timerState.active = true;
  timerState.label = label;
  timerState.remainingSec = sec;
  timerState.endAtMs = Date.now() + sec * 1000;
  clearInterval(timerState.intervalId);
  timerState.intervalId = setInterval(tickTimer, 250);
  updateTimerUI();
}

function adjustTimer(deltaSec) {
  if (!timerState.active) return;
  timerState.remainingSec = Math.max(5, timerState.remainingSec + deltaSec);
  timerState.endAtMs = Date.now() + timerState.remainingSec * 1000;
  updateTimerUI();
}

function stopTimer() {
  timerState.active = false;
  clearInterval(timerState.intervalId);
  timerState.intervalId = null;
  updateTimerUI();
}

// ---------- Progression & History ----------
function getPreviousTopSet(week, dayId, ex) {
  for (let w = week - 1; w >= 1; w--) {
    const dayLog = state.logs[String(w)]?.[dayId];
    const sets = dayLog?.exercises?.[ex.id];
    if (!Array.isArray(sets)) continue;
    const valid = sets.filter((s) => Number.isFinite(parseNum(s.weight)) && parseNum(s.weight) > 0);
    if (valid.length > 0) {
      return {
        week: w,
        weight: parseNum(valid[0].weight),
        reps: parseNum(valid[0].reps)
      };
    }
  }
  return null;
}

function getSimpleGoalText(week, dayId, ex) {
  const prev = getPreviousTopSet(week, dayId, ex);
  if (!prev) return null;

  const fund = FUNDAMENTALS.find((f) => f.id === ex.fundamental);
  const wStr = formatNum(prev.weight);

  if (ex.topBackoff && fund && Number.isFinite(prev.reps)) {
    if (prev.reps >= fund.maxReps) {
      return `🎯 Oggi prova: ${formatNum(prev.weight + fund.incrementKg)} kg × ${fund.minReps}`;
    }
    return `🎯 Oggi punta a: ${wStr} kg × ${prev.reps + 1}`;
  }

  return `🎯 Scorsa volta: ${wStr} kg${Number.isFinite(prev.reps) ? ` × ${formatNum(prev.reps)}` : ''}`;
}

function getDayCompletion(week, dayDef) {
  const dayLog = state.logs[String(week)]?.[dayDef.id];
  let totalSets = 0;
  let doneSets = 0;

  for (const ex of dayDef.exercises) {
    const saved = dayLog?.exercises?.[ex.id];
    const count = Array.isArray(saved) && saved.length ? saved.length : Number(ex.sets) || 3;
    totalSets += count;
    if (Array.isArray(saved)) {
      doneSets += saved.filter((s) => s.done).length;
    }
  }

  if (dayDef.runKey) {
    totalSets += 1;
    if (state.runLogs[String(week)]?.[dayDef.runKey]?.done) {
      doneSets += 1;
    }
  }

  return { doneSets, totalSets };
}

function getFundamentalStats(fundId) {
  const history = [];
  let bestWeight = 0;
  let bestReps = 0;
  let firstWeight = null;

  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    let weekMaxW = 0;
    let weekReps = 0;

    for (const dayDef of state.program) {
      const dayLog = state.logs[String(w)]?.[dayDef.id];
      if (!dayLog?.exercises) continue;
      for (const ex of dayDef.exercises) {
        if (ex.fundamental !== fundId) continue;
        const sets = dayLog.exercises[ex.id];
        if (!Array.isArray(sets)) continue;
        for (const s of sets) {
          const wt = parseNum(s.weight);
          const rp = parseNum(s.reps);
          if (!Number.isFinite(wt) || wt <= 0) continue;
          if (wt > weekMaxW || (wt === weekMaxW && (rp || 0) > weekReps)) {
            weekMaxW = wt;
            weekReps = Number.isFinite(rp) ? rp : 0;
          }
          if (wt > bestWeight || (wt === bestWeight && (rp || 0) > bestReps)) {
            bestWeight = wt;
            bestReps = Number.isFinite(rp) ? rp : 0;
          }
        }
      }
    }

    if (weekMaxW > 0) {
      if (firstWeight === null) firstWeight = weekMaxW;
      history.push({ week: w, weight: weekMaxW, reps: weekReps });
    }
  }

  return { bestWeight, bestReps, firstWeight, history };
}

// ---------- Rendering: Header & Nav ----------
function renderHeader() {
  const select = document.getElementById('week-select');
  if (select.options.length !== TOTAL_WEEKS) {
    select.innerHTML = RUNNING_WEEKS.map(
      (w) => `<option value="${w.week}">Sett. ${w.week}/16</option>`
    ).join('');
  }
  select.value = String(state.currentWeek);

  const meta = getWeekMeta();
  document.getElementById('header-deload-pill').hidden = !meta.deload;
  document.getElementById('prev-week-btn').disabled = state.currentWeek <= 1;
  document.getElementById('next-week-btn').disabled = state.currentWeek >= TOTAL_WEEKS;
}

function renderNavigation() {
  ['workout', 'running', 'progress'].forEach((v) => {
    const section = document.getElementById(`view-${v}`);
    if (section) section.hidden = state.currentTab !== v;
  });

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === state.currentTab);
  });
}

// ---------- Rendering: Tab 1 (Oggi) ----------
function renderMobilityChecklist(containerId, countId, routineKey, dayLog) {
  const routine = MOBILITY_ROUTINES[routineKey];
  const container = document.getElementById(containerId);
  const countEl = document.getElementById(countId);
  if (!routine || !container) return;

  let checkedCount = 0;
  container.innerHTML = routine.items
    .map((item) => {
      const checked = Boolean(dayLog.mobility[item.id]);
      if (checked) checkedCount++;
      const timerBtn = item.timerSec
        ? `<button type="button" class="btn btn-sm btn-soft" data-start-timer="${item.timerSec}" data-timer-label="${escapeHtml(item.name)}">⏱ ${item.timerSec}"</button>`
        : '';
      return `
        <div class="mobility-item">
          <label class="mobility-check-label">
            <input type="checkbox" data-mobility-id="${escapeHtml(item.id)}" ${checked ? 'checked' : ''}>
            <span>
              <strong>${escapeHtml(item.name)}</strong>
              <span class="muted-text" style="display:block;">${escapeHtml(item.dose)} · ${escapeHtml(item.cue)}</span>
            </span>
          </label>
          ${timerBtn}
        </div>
      `;
    })
    .join('');

  if (countEl) countEl.textContent = `${checkedCount}/${routine.items.length}`;
}

function updateDayProgressOnly() {
  const dayDef = getDayDef();
  const { doneSets, totalSets } = getDayCompletion(state.currentWeek, dayDef);
  const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
  const fill = document.getElementById('day-progress-fill');
  const label = document.getElementById('day-progress-text');
  if (fill) fill.style.width = `${pct}%`;
  if (label) label.textContent = `${doneSets}/${totalSets}`;

  const activeDot = document.querySelector(`.day-btn[data-day="${dayDef.id}"] .day-status-dot`);
  if (activeDot) {
    activeDot.className = 'day-status-dot';
    if (doneSets > 0 && doneSets >= totalSets) activeDot.classList.add('done');
    else if (doneSets > 0) activeDot.classList.add('partial');
  }
}

function renderElbowButtons(elbowVal) {
  const val = Number(elbowVal) || 0;
  const activeKey = val <= 2 ? 0 : val === 3 ? 3 : 5;
  document.querySelectorAll('.elbow-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.elbow) === activeKey);
  });

  const advice = document.getElementById('elbow-advice');
  if (activeKey === 0) {
    advice.hidden = true;
    advice.textContent = '';
  } else if (activeKey === 3) {
    advice.hidden = false;
    advice.textContent = 'Consiglio: scalda bene polsi e gomiti e usa prese neutre dove puoi.';
  } else {
    advice.hidden = false;
    advice.textContent = 'Attenzione: passa a prese neutre con manubri e riduci gli esercizi braccia per 1 settimana.';
  }
}

function renderWorkoutView() {
  const week = state.currentWeek;
  const weekMeta = getWeekMeta(week);
  const dayDef = getDayDef();
  const dayLog = getDayLog(week, dayDef.id);

  // 4-Column Chunky Day Grid
  document.getElementById('day-tabs').innerHTML = state.program
    .map((d) => {
      const meta = DAY_PILL_META[d.id] || { short: d.dayName.slice(0, 3).toUpperCase(), focus: '' };
      const { doneSets, totalSets } = getDayCompletion(week, d);
      const dotClass =
        doneSets > 0 && doneSets >= totalSets ? 'done' : doneSets > 0 ? 'partial' : '';
      const selected = d.id === dayDef.id;
      return `
        <button type="button" role="tab" class="day-btn" data-day="${escapeHtml(d.id)}" aria-selected="${selected ? 'true' : 'false'}">
          <span class="day-status-dot ${dotClass}" aria-hidden="true"></span>
          <span class="day-btn-name">${escapeHtml(meta.short)}</span>
          <span class="day-btn-sub">${escapeHtml(meta.focus)}</span>
        </button>
      `;
    })
    .join('');

  // Deload Banner
  const banner = document.getElementById('week-banner');
  if (weekMeta.deload) {
    banner.hidden = false;
    banner.innerHTML = `
      <div>
        <strong>⚡ Settimana di Scarico</strong>
        <div class="muted-text" style="color:inherit;opacity:0.9;">Fai metà serie per recuperare e diventare più forte.</div>
      </div>
      <button type="button" class="btn btn-sm btn-soft" id="apply-deload-btn">Riduci serie ora</button>
    `;
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
  }

  // Simple Progress Card
  const { doneSets, totalSets } = getDayCompletion(week, dayDef);
  const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
  document.getElementById('day-hero-card').innerHTML = `
    <div class="today-progress-top">
      <h1 class="today-title">${escapeHtml(dayDef.title)}</h1>
      <span class="count-pill" id="day-progress-text">${doneSets}/${totalSets}</span>
    </div>
    <div class="progress-track">
      <div class="progress-fill" id="day-progress-fill" style="width:${pct}%"></div>
    </div>
  `;

  // Pre-Mobility
  const preKey = dayDef.mobilityKey || 'pre_lower';
  renderMobilityChecklist('pre-mobility-body', 'pre-mobility-count', preKey, dayLog);

  // Exercises
  document.getElementById('exercises-list').innerHTML = dayDef.exercises
    .map((ex, idx) => {
      const sets = getExerciseSets(week, dayDef.id, ex);
      const goalText = getSimpleGoalText(week, dayDef.id, ex);
      const isFund = Boolean(ex.fundamental);

      const rowsHtml = sets
        .map((s, sIdx) => {
          const isTop = ex.topBackoff && sIdx === 0;
          const tag = isTop ? 'TOP' : `${sIdx + 1}`;
          return `
            <div class="set-row ${isTop ? 'is-top' : ''} ${s.done ? 'is-done' : ''}" data-ex-id="${escapeHtml(ex.id)}" data-set-idx="${sIdx}">
              <span class="set-tag">${tag}</span>
              <input type="text" inputmode="decimal" class="set-input" data-field="weight" value="${escapeHtml(s.weight)}" placeholder="kg" aria-label="Kg serie ${sIdx + 1} ${escapeHtml(ex.name)}">
              <input type="text" inputmode="numeric" class="set-input" data-field="reps" value="${escapeHtml(s.reps)}" placeholder="rip" aria-label="Ripetizioni serie ${sIdx + 1} ${escapeHtml(ex.name)}">
              <button type="button" class="big-check-btn" data-action="toggle-done" aria-pressed="${s.done ? 'true' : 'false'}" aria-label="Segna serie ${sIdx + 1} completata">
                ${s.done ? '✓' : ''}
              </button>
            </div>
          `;
        })
        .join('');

      return `
        <article class="card exercise-card ${isFund ? 'is-fundamental' : ''}">
          <div class="ex-top">
            <div class="ex-title-wrap">
              <h2 class="ex-title">${idx + 1}. ${escapeHtml(ex.name)}</h2>
              <div class="ex-meta-line">
                ${isFund ? '<span class="star-badge">⭐ FONDAMENTALE</span>' : ''}
                <span>${sets.length} serie · ${escapeHtml(ex.targetReps)}</span>
              </div>
            </div>
            <div class="ex-actions">
              <button type="button" class="timer-chip-btn" data-start-timer="${Number(ex.restSeconds) || 90}" data-timer-label="Rec. ${escapeHtml(ex.name)}" aria-label="Avvia timer ${escapeHtml(ex.name)}">
                ⏱ ${formatRestLabel(ex.restSeconds)}
              </button>
              <button type="button" class="edit-icon-btn" data-edit-exercise="${escapeHtml(ex.id)}" aria-label="Modifica ${escapeHtml(ex.name)}">
                ✏️
              </button>
            </div>
          </div>

          ${
            goalText || ex.topBackoff
              ? `<div class="goal-pill">
                  <span>${escapeHtml(goalText || 'Serie 1 pesante → le altre vanno al -10%')}</span>
                  ${ex.topBackoff ? `<button type="button" class="btn btn-sm btn-soft" data-apply-backoff="${escapeHtml(ex.id)}">Calcola -10%</button>` : ''}
                </div>`
              : ''
          }

          <div class="sets-list">
            <div class="sets-head">
              <span>Serie</span>
              <span>Kg</span>
              <span>Rip</span>
              <span>Fatto</span>
            </div>
            ${rowsHtml}
          </div>

          <div class="ex-bottom-links">
            <div class="btn-row">
              <button type="button" class="btn btn-sm btn-soft" data-add-set="${escapeHtml(ex.id)}">+ Serie</button>
              <button type="button" class="btn btn-sm btn-soft" data-remove-set="${escapeHtml(ex.id)}">- Serie</button>
            </div>
            ${
              ex.note
                ? `<details class="tiny-tip">
                    <summary>💡 Consiglio</summary>
                    <p>${escapeHtml(ex.note)}</p>
                  </details>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  // Integrated Run Card (only Mar & Sab)
  const runSlot = document.getElementById('workout-run-slot');
  if (dayDef.runKey) {
    const rKey = dayDef.runKey;
    const planned = rKey === 'run1' ? weekMeta.run1 : weekMeta.run2;
    const rLog = getRunLog(week, rKey);
    const displayPlan = rLog.customPlan || planned;
    const pace = calcPace(parseNum(rLog.minutes), parseNum(rLog.km));

    runSlot.innerHTML = `
      <article class="card run-card">
        <div class="ex-top">
          <div>
            <span class="star-badge" style="background:var(--sky-soft);color:var(--sky);">🏃 CORSA DI OGGI</span>
            <p class="run-big-plan">${escapeHtml(displayPlan)}</p>
            <p class="muted-text" style="margin:0;">Ritmo facile: devi riuscire a parlare senza affanno.</p>
          </div>
          <button type="button" class="edit-icon-btn" data-open-run-modal="${week}:${rKey}" aria-label="Modifica o aggiungi nota alla corsa">
            ✏️
          </button>
        </div>

        <div class="run-inputs-2">
          <div class="field-group">
            <label for="inline-run-min" class="field-label">Minuti</label>
            <input type="text" inputmode="decimal" id="inline-run-min" value="${escapeHtml(rLog.minutes)}" placeholder="${rKey === 'run1' ? weekMeta.run1Min : weekMeta.run2Min}">
          </div>
          <div class="field-group">
            <label for="inline-run-km" class="field-label">Km fatti</label>
            <input type="text" inputmode="decimal" id="inline-run-km" value="${escapeHtml(rLog.km)}" placeholder="0.0">
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.75rem;">
          <span class="pace-pill" id="inline-run-pace">Passo: ${escapeHtml(pace)}</span>
        </div>

        <button type="button" class="btn btn-full ${rLog.done ? 'btn-green' : 'btn-sky'}" id="inline-run-done-btn" aria-pressed="${rLog.done ? 'true' : 'false'}">
          ${rLog.done ? '✓ CORSA COMPLETATA!' : '✓ SEGNA CORSA FATTA'}
        </button>
      </article>
    `;
  } else {
    runSlot.innerHTML = '';
  }

  // Elbow Traffic Light & Notes
  renderElbowButtons(dayLog.elbowPain);
  document.getElementById('session-notes').value = dayLog.notes || '';

  // Post Mobility
  const postKey = dayDef.postMobilityKey || 'post_lower';
  renderMobilityChecklist('post-mobility-body', 'post-mobility-count', postKey, dayLog);
}

// ---------- Rendering: Tab 2 (Corsa) ----------
function renderRunningView() {
  let completedRuns = 0;
  let totalKm = 0;
  let maxKmSingle = 0;

  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    ['run1', 'run2'].forEach((rk) => {
      const log = state.runLogs[String(w)]?.[rk];
      if (log?.done) completedRuns++;
      const km = parseNum(log?.km);
      if (Number.isFinite(km) && km > 0) {
        totalKm += km;
        if (km > maxKmSingle) maxKmSingle = km;
      }
    });
  }

  const pct = Math.round((completedRuns / 32) * 100);
  const wCur = state.currentWeek;

  document.getElementById('running-hero').innerHTML = `
    <div class="today-progress-top">
      <div>
        <h1 class="section-heading-lg">🏃 Da 0 a 10 km</h1>
        <p class="muted-text">Corri piano all’inizio: se hai il fiatone, cammina 30–60".</p>
      </div>
      <span class="count-pill">${completedRuns}/32</span>
    </div>
    <div class="progress-track" style="margin-top:0.75rem;">
      <div class="progress-fill run" style="width:${pct}%"></div>
    </div>
    <div class="milestones-row">
      <div class="milestone-box ${completedRuns >= 1 ? 'reached' : ''}">🌱<br>Via!</div>
      <div class="milestone-box ${wCur >= 7 || maxKmSingle >= 5 ? 'reached' : ''}">🎯<br>5 km</div>
      <div class="milestone-box ${wCur >= 11 || maxKmSingle >= 8 ? 'reached' : ''}">🔥<br>8 km</div>
      <div class="milestone-box ${maxKmSingle >= 10 || completedRuns >= 32 ? 'reached' : ''}">🏆<br>10 km</div>
    </div>
    <div class="run-stats-row">
      <span class="pace-pill">Totale: ${formatNum(totalKm)} km</span>
      <span class="pace-pill">Record uscita: ${formatNum(maxKmSingle)} km</span>
    </div>
  `;

  document.getElementById('running-zones-body').innerHTML = RUNNING_ZONES.map(
    (z) => `
      <div class="rule-mini">
        <strong>${escapeHtml(z.zone)}</strong>
        <p class="muted-text" style="margin-top:0.15rem;">${escapeHtml(z.talkTest)}</p>
      </div>
    `
  ).join('');

  const phases = [
    { id: 1, title: 'Fase 1 (Sett. 1–4) · Abituare le gambe' },
    { id: 2, title: 'Fase 2 (Sett. 5–8) · Primi 5 km continui' },
    { id: 3, title: 'Fase 3 (Sett. 9–12) · Verso gli 8 km' },
    { id: 4, title: 'Fase 4 (Sett. 13–16) · Traguardo 10 km 🏆' }
  ];

  document.getElementById('running-phases-list').innerHTML = phases
    .map((phase) => {
      const weeks = RUNNING_WEEKS.filter((w) => w.phase === phase.id);
      return `
        <article class="card">
          <h2 class="section-heading" style="margin-bottom:0.7rem;">${escapeHtml(phase.title)}</h2>
          <div class="stack-lg" style="gap:0.65rem;">
            ${weeks
              .map((w) => {
                const r1 = getRunLog(w.week, 'run1');
                const r2 = getRunLog(w.week, 'run2');
                const r1Text = r1.customPlan || w.run1;
                const r2Text = r2.customPlan || w.run2;
                return `
                  <div class="run-week-card ${w.week === state.currentWeek ? 'is-current' : ''}">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <strong>Settimana ${w.week} ${w.deload ? '⚡ Scarico' : ''}</strong>
                      <span class="muted-text" style="margin:0;">${escapeHtml(w.goal)}</span>
                    </div>
                    <div class="run-slot-grid">
                      <button type="button" class="run-slot-btn ${r1.done ? 'is-done' : ''}" data-open-run-modal="${w.week}:run1">
                        <div style="display:flex;justify-content:space-between;width:100%;font-size:0.8rem;font-weight:800;">
                          <span>MAR · Corsa 1</span>
                          <span>${r1.done ? '✓ Fatta' : 'Tocca per segnare'}</span>
                        </div>
                        <strong style="font-size:0.95rem;">${escapeHtml(r1Text)}</strong>
                        ${r1.km || r1.minutes ? `<span class="muted-text" style="margin:0;">${r1.minutes || '—'}' · ${r1.km || '—'} km</span>` : ''}
                      </button>

                      <button type="button" class="run-slot-btn ${r2.done ? 'is-done' : ''}" data-open-run-modal="${w.week}:run2">
                        <div style="display:flex;justify-content:space-between;width:100%;font-size:0.8rem;font-weight:800;">
                          <span>SAB · Corsa 2</span>
                          <span>${r2.done ? '✓ Fatta' : 'Tocca per segnare'}</span>
                        </div>
                        <strong style="font-size:0.95rem;">${escapeHtml(r2Text)}</strong>
                        ${r2.km || r2.minutes ? `<span class="muted-text" style="margin:0;">${r2.minutes || '—'}' · ${r2.km || '—'} km</span>` : ''}
                      </button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </article>
      `;
    })
    .join('');
}

// ---------- Rendering: Tab 3 (Record) ----------
function renderLineChartSVG(points) {
  const width = 540;
  const height = 200;
  const padL = 42;
  const padR = 16;
  const padT = 20;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  if (!points.length) {
    return `<p class="muted-text">Inserisci un peso nella scheda “Oggi” per vedere subito la tua curva di crescita!</p>`;
  }

  const values = points.map((p) => p.weight);
  const minVal = Math.max(0, Math.floor(Math.min(...values) * 0.9));
  const maxVal = Math.ceil(Math.max(...values) * 1.08) || 100;
  const span = Math.max(5, maxVal - minVal);

  const xPos = (w) => padL + ((w - 1) / (TOTAL_WEEKS - 1)) * innerW;
  const yPos = (v) => padT + innerH - ((v - minVal) / span) * innerH;

  const coords = points.map((p) => ({ x: xPos(p.week), y: yPos(p.weight), val: p.weight, week: p.week }));
  const polylinePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = padT + innerH * (1 - ratio);
      const label = Math.round(minVal + span * ratio);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="4 4" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--muted)" font-size="11" font-family="var(--font-mono)">${label}</text>
      `;
    })
    .join('');

  const weekTicks = [1, 4, 8, 12, 16]
    .map(
      (w) => `
      <text x="${xPos(w)}" y="${height - 8}" text-anchor="middle" fill="var(--muted)" font-size="11" font-family="var(--font-mono)">S${w}</text>
    `
    )
    .join('');

  const dots = coords
    .map(
      (c) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5.5" fill="var(--primary)" stroke="var(--surface)" stroke-width="2.5" />
      <text x="${c.x.toFixed(1)}" y="${(c.y - 10).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700" font-family="var(--font-mono)">${formatNum(c.val)}</text>
    `
    )
    .join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafico progressione">
      ${gridLines}
      ${weekTicks}
      ${coords.length > 1 ? `<polyline fill="none" stroke="var(--primary)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${polylinePts}" />` : ''}
      ${dots}
    </svg>
  `;
}

function renderRunChartSVG() {
  const width = 540;
  const height = 180;
  const padL = 32;
  const padR = 12;
  const padT = 18;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const data = RUNNING_WEEKS.map((w) => {
    const r1 = state.runLogs[String(w.week)]?.run1;
    const r2 = state.runLogs[String(w.week)]?.run2;
    const km = (parseNum(r1?.km) || 0) + (parseNum(r2?.km) || 0);
    return { week: w.week, km };
  });

  const maxVal = Math.max(10, ...data.map((d) => d.km));
  const barSlot = innerW / TOTAL_WEEKS;
  const barW = Math.max(11, barSlot - 6);

  const bars = data
    .map((d, i) => {
      const h = d.km > 0 ? Math.max(5, (d.km / maxVal) * innerH) : 3;
      const x = padL + i * barSlot + 3;
      const y = padT + innerH - h;
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${d.km > 0 ? 'var(--sky)' : 'var(--surface-2)'}" />
        ${d.km > 0 ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="10" font-weight="700" font-family="var(--font-mono)">${formatNum(d.km)}</text>` : ''}
        <text x="${(x + barW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="var(--muted)" font-size="10" font-family="var(--font-mono)">${d.week}</text>
      `;
    })
    .join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafico chilometri settimanali">
      <line x1="${padL}" y1="${padT + innerH}" x2="${width - padR}" y2="${padT + innerH}" stroke="var(--border)" stroke-width="2" />
      ${bars}
    </svg>
  `;
}

function renderProgressView() {
  const selectedId = state.chartLift || 'squat';

  document.getElementById('pr-grid').innerHTML = FUNDAMENTALS.map((f) => {
    const stats = getFundamentalStats(f.id);
    const delta =
      stats.firstWeight && stats.bestWeight > stats.firstWeight
        ? `+${formatNum(stats.bestWeight - stats.firstWeight)} kg`
        : '';
    const repsText = stats.bestReps ? ` × ${stats.bestReps}` : '';

    return `
      <button type="button" class="trophy-card ${f.id === selectedId ? 'selected' : ''}" data-select-lift="${f.id}">
        <span class="trophy-label">${escapeHtml(f.short)}</span>
        <span class="trophy-kg">${stats.bestWeight ? `${formatNum(stats.bestWeight)} kg` : '—'}</span>
        <span class="trophy-sub">${stats.bestWeight ? `${repsText}${delta ? ` (${delta})` : ''}` : 'Da registrare'}</span>
      </button>
    `;
  }).join('');

  const fundObj = FUNDAMENTALS.find((f) => f.id === selectedId) || FUNDAMENTALS[0];
  document.getElementById('chart-title').textContent = `Andamento: ${fundObj.label}`;
  const stats = getFundamentalStats(fundObj.id);
  document.getElementById('strength-chart-wrap').innerHTML = renderLineChartSVG(stats.history);

  let totalKm = 0;
  let completedRuns = 0;
  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    ['run1', 'run2'].forEach((rk) => {
      const log = state.runLogs[String(w)]?.[rk];
      if (log?.done) completedRuns++;
      const km = parseNum(log?.km);
      if (Number.isFinite(km) && km > 0) totalKm += km;
    });
  }

  document.getElementById('run-summary-pills').innerHTML = `
    <span class="pace-pill">Totale: ${formatNum(totalKm)} km</span>
    <span class="pace-pill">${completedRuns}/32 corse fatte</span>
  `;
  document.getElementById('run-chart-wrap').innerHTML = renderRunChartSVG();
}

function renderRulesInSettings() {
  document.getElementById('hybrid-rules-list').innerHTML = HYBRID_RULES.map(
    (r) => `
      <div class="rule-mini">
        <strong>${escapeHtml(r.title)}:</strong> ${escapeHtml(r.body)}
      </div>
    `
  ).join('');
}

function renderAll() {
  applyTheme();
  renderHeader();
  renderNavigation();
  if (state.currentTab === 'workout') renderWorkoutView();
  else if (state.currentTab === 'running') renderRunningView();
  else if (state.currentTab === 'progress') renderProgressView();
}

// ---------- Dialogs ----------
function setupDialogFallbacks() {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    });
  }

  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('close', () => {
      if (dialog.id !== 'confirm-dialog') {
        dialog.returnValue = '';
      }
    });
  });
}

function askConfirm(message, okLabel = 'Conferma') {
  return new Promise((resolve) => {
    const dialog = document.getElementById('confirm-dialog');
    document.getElementById('confirm-dialog-message').textContent = message;
    document.getElementById('confirm-ok-btn').textContent = okLabel;
    dialog.returnValue = '';

    const onClose = () => {
      const ok = dialog.returnValue === 'confirm';
      dialog.returnValue = '';
      dialog.removeEventListener('close', onClose);
      resolve(ok);
    };
    dialog.addEventListener('close', onClose);
    dialog.showModal();
  });
}

function openExerciseModal(exId = null) {
  const dayDef = getDayDef();
  const dialog = document.getElementById('exercise-dialog');
  const ex = exId ? dayDef.exercises.find((item) => item.id === exId) : null;

  document.getElementById('ex-dialog-title').textContent = ex ? 'Modifica Esercizio' : 'Nuovo Esercizio';
  document.getElementById('ex-edit-id').value = ex ? ex.id : '';
  document.getElementById('ex-name-input').value = ex ? ex.name : '';
  document.getElementById('ex-sets-input').value = ex ? String(ex.sets) : '3';
  document.getElementById('ex-reps-input').value = ex ? ex.targetReps : '8–10';
  document.getElementById('ex-rest-input').value = ex ? String(ex.restSeconds || 120) : '120';
  document.getElementById('ex-fundamental-select').value = ex?.fundamental || '';
  document.getElementById('ex-topbackoff-check').checked = Boolean(ex?.topBackoff);
  document.getElementById('ex-note-input').value = ex?.note || '';

  document.getElementById('ex-delete-btn').hidden = !ex;
  dialog.showModal();
}

function openRunModal(week, runKey) {
  const weekMeta = getWeekMeta(week);
  const rLog = getRunLog(week, runKey);
  const defaultPlan = runKey === 'run1' ? weekMeta.run1 : weekMeta.run2;

  document.getElementById('run-dialog-title').textContent = `Sett. ${week} · ${runKey === 'run1' ? 'Corsa 1 (Mar)' : 'Corsa 2 (Sab)'}`;
  document.getElementById('run-edit-week').value = String(week);
  document.getElementById('run-edit-key').value = runKey;
  document.getElementById('run-plan-input').value = rLog.customPlan || defaultPlan;
  document.getElementById('run-done-check').checked = Boolean(rLog.done);
  document.getElementById('run-min-input').value = rLog.minutes || '';
  document.getElementById('run-km-input').value = rLog.km || '';
  document.getElementById('run-notes-input').value = rLog.notes || '';
  updateModalRunPace();

  document.getElementById('run-dialog').showModal();
}

function updateModalRunPace() {
  const min = parseNum(document.getElementById('run-min-input').value);
  const km = parseNum(document.getElementById('run-km-input').value);
  document.getElementById('run-pace-preview').textContent = `Passo: ${calcPace(min, km)}`;
}

// ---------- Automations ----------
function applyAutoBackoff(week, dayId, ex, forceOverwrite = false) {
  const sets = getExerciseSets(week, dayId, ex);
  const topW = parseNum(sets[0]?.weight);
  if (!Number.isFinite(topW) || topW <= 0) {
    if (forceOverwrite) showToast('Scrivi prima i kg nella serie TOP!');
    return false;
  }
  const backoffW = formatNum(roundTo2_5(topW * 0.9));
  let changed = false;
  for (let i = 1; i < sets.length; i++) {
    if (forceOverwrite || !String(sets[i].weight || '').trim()) {
      sets[i].weight = backoffW;
      changed = true;
    }
  }
  return changed;
}

function applyDeloadToCurrentDay() {
  const dayDef = getDayDef();
  const week = state.currentWeek;
  dayDef.exercises.forEach((ex) => {
    const sets = getExerciseSets(week, dayDef.id, ex);
    const targetLen = ex.topBackoff ? 2 : Math.max(1, Math.min(2, sets.length));
    if (sets.length > targetLen) {
      sets.length = targetLen;
    }
  });
  saveState();
  renderWorkoutView();
  showToast('Serie ridotte per lo scarico!');
}

// ---------- Backup ----------
function encodeSyncCode(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function decodeSyncCode(code) {
  const bin = atob(code.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function applyImportedData(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.program)) {
    throw new Error('Formato non valido');
  }
  state = { ...defaultState(), ...data };
  saveState();
  renderAll();
  showToast('Dati caricati!');
}

// ---------- Events ----------
function initEvents() {
  document.getElementById('prev-week-btn').addEventListener('click', () => {
    if (state.currentWeek > 1) {
      state.currentWeek--;
      saveState();
      renderAll();
    }
  });

  document.getElementById('next-week-btn').addEventListener('click', () => {
    if (state.currentWeek < TOTAL_WEEKS) {
      state.currentWeek++;
      saveState();
      renderAll();
    }
  });

  document.getElementById('week-select').addEventListener('change', (e) => {
    state.currentWeek = Number(e.target.value) || 1;
    saveState();
    renderAll();
  });

  document.getElementById('open-settings-btn').addEventListener('click', () => {
    renderRulesInSettings();
    applyTheme();
    document.getElementById('settings-dialog').showModal();
  });

  document.getElementById('settings-dialog-close').addEventListener('click', () => {
    document.getElementById('settings-dialog').close();
  });

  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      state.currentTab = navBtn.dataset.nav;
      saveState();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const dayBtn = e.target.closest('[data-day]');
    if (dayBtn) {
      state.currentDay = dayBtn.dataset.day;
      saveState();
      renderWorkoutView();
      return;
    }

    const timerBtn = e.target.closest('[data-start-timer]');
    if (timerBtn) {
      startTimer(Number(timerBtn.dataset.startTimer), timerBtn.dataset.timerLabel || 'Recupero');
      return;
    }

    const editExBtn = e.target.closest('[data-edit-exercise]');
    if (editExBtn) {
      openExerciseModal(editExBtn.dataset.editExercise);
      return;
    }

    const backoffBtn = e.target.closest('[data-apply-backoff]');
    if (backoffBtn) {
      const ex = getDayDef().exercises.find((item) => item.id === backoffBtn.dataset.applyBackoff);
      if (ex && applyAutoBackoff(state.currentWeek, state.currentDay, ex, true)) {
        saveState();
        renderWorkoutView();
        showToast('-10% calcolato!');
      }
      return;
    }

    const addSetBtn = e.target.closest('[data-add-set]');
    if (addSetBtn) {
      const ex = getDayDef().exercises.find((item) => item.id === addSetBtn.dataset.addSet);
      if (ex) {
        const sets = getExerciseSets(state.currentWeek, state.currentDay, ex);
        const last = sets[sets.length - 1] || { weight: '', reps: '' };
        sets.push({ weight: last.weight, reps: last.reps, done: false });
        saveState();
        renderWorkoutView();
      }
      return;
    }

    const remSetBtn = e.target.closest('[data-remove-set]');
    if (remSetBtn) {
      const ex = getDayDef().exercises.find((item) => item.id === remSetBtn.dataset.removeSet);
      if (ex) {
        const sets = getExerciseSets(state.currentWeek, state.currentDay, ex);
        if (sets.length > 1) {
          sets.pop();
          saveState();
          renderWorkoutView();
        }
      }
      return;
    }

    const doneBtn = e.target.closest('[data-action="toggle-done"]');
    if (doneBtn) {
      const row = doneBtn.closest('.set-row');
      const exId = row?.dataset.exId;
      const sIdx = Number(row?.dataset.setIdx);
      const ex = getDayDef().exercises.find((item) => item.id === exId);
      if (ex) {
        const sets = getExerciseSets(state.currentWeek, state.currentDay, ex);
        if (sets[sIdx]) {
          sets[sIdx].done = !sets[sIdx].done;
          row.classList.toggle('is-done', sets[sIdx].done);
          doneBtn.setAttribute('aria-pressed', sets[sIdx].done ? 'true' : 'false');
          doneBtn.textContent = sets[sIdx].done ? '✓' : '';
          saveState();
          updateDayProgressOnly();
          if (sets[sIdx].done && sIdx < sets.length - 1) {
            startTimer(ex.restSeconds || 90, `Rec. ${ex.name}`);
          }
        }
      }
      return;
    }

    const elbowBtn = e.target.closest('.elbow-btn');
    if (elbowBtn) {
      const val = Number(elbowBtn.dataset.elbow) || 0;
      const dayLog = getDayLog(state.currentWeek, state.currentDay);
      dayLog.elbowPain = val;
      saveState();
      renderElbowButtons(val);
      return;
    }

    if (e.target.id === 'apply-deload-btn') {
      applyDeloadToCurrentDay();
      return;
    }

    if (e.target.id === 'inline-run-done-btn') {
      const dayDef = getDayDef();
      if (dayDef.runKey) {
        const rLog = getRunLog(state.currentWeek, dayDef.runKey);
        rLog.done = !rLog.done;
        saveState();
        renderWorkoutView();
      }
      return;
    }

    const runModalTrigger = e.target.closest('[data-open-run-modal]');
    if (runModalTrigger) {
      const [wStr, rKey] = runModalTrigger.dataset.openRunModal.split(':');
      openRunModal(Number(wStr), rKey);
      return;
    }

    const liftCard = e.target.closest('[data-select-lift]');
    if (liftCard) {
      state.chartLift = liftCard.dataset.selectLift;
      saveState();
      renderProgressView();
      return;
    }

    const themeBtn = e.target.closest('[data-theme-choice]');
    if (themeBtn) {
      state.theme = themeBtn.dataset.themeChoice;
      saveState();
      applyTheme();
    }
  });

  const mainEl = document.getElementById('main-content');
  mainEl.addEventListener('input', (e) => {
    const target = e.target;
    const row = target.closest('.set-row');
    if (row && target.dataset.field) {
      const exId = row.dataset.exId;
      const sIdx = Number(row.dataset.setIdx);
      const ex = getDayDef().exercises.find((item) => item.id === exId);
      if (ex) {
        const sets = getExerciseSets(state.currentWeek, state.currentDay, ex);
        if (sets[sIdx]) {
          sets[sIdx][target.dataset.field] = target.value;
          saveState();
        }
      }
      return;
    }

    if (target.id === 'inline-run-min' || target.id === 'inline-run-km') {
      const dayDef = getDayDef();
      if (!dayDef.runKey) return;
      const rLog = getRunLog(state.currentWeek, dayDef.runKey);
      if (target.id === 'inline-run-min') rLog.minutes = target.value;
      if (target.id === 'inline-run-km') rLog.km = target.value;
      saveState();
      const paceEl = document.getElementById('inline-run-pace');
      if (paceEl) paceEl.textContent = `Passo: ${calcPace(parseNum(rLog.minutes), parseNum(rLog.km))}`;
      return;
    }

    if (target.id === 'session-notes') {
      const dayLog = getDayLog(state.currentWeek, state.currentDay);
      dayLog.notes = target.value;
      saveState();
    }
  });

  mainEl.addEventListener('change', (e) => {
    const target = e.target;
    if (target.matches('[data-mobility-id]')) {
      const dayLog = getDayLog(state.currentWeek, state.currentDay);
      dayLog.mobility[target.dataset.mobilityId] = target.checked;
      saveState();
      const dayDef = getDayDef();
      renderMobilityChecklist('pre-mobility-body', 'pre-mobility-count', dayDef.mobilityKey || 'pre_lower', dayLog);
      renderMobilityChecklist('post-mobility-body', 'post-mobility-count', dayDef.postMobilityKey || 'post_lower', dayLog);
      return;
    }

    const row = target.closest('.set-row');
    if (row && target.dataset.field === 'weight' && Number(row.dataset.setIdx) === 0) {
      const exId = row.dataset.exId;
      const ex = getDayDef().exercises.find((item) => item.id === exId);
      if (ex?.topBackoff && applyAutoBackoff(state.currentWeek, state.currentDay, ex, false)) {
        saveState();
        renderWorkoutView();
      }
    }
  });

  document.getElementById('add-exercise-btn').addEventListener('click', () => {
    openExerciseModal(null);
  });

  document.getElementById('ex-dialog-close').addEventListener('click', () => {
    document.getElementById('exercise-dialog').close();
  });
  document.getElementById('ex-cancel-btn').addEventListener('click', () => {
    document.getElementById('exercise-dialog').close();
  });

  document.getElementById('exercise-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const dayDef = getDayDef();
    const editId = document.getElementById('ex-edit-id').value;
    const name = document.getElementById('ex-name-input').value.trim();
    const sets = Math.max(1, Math.min(12, parseInt(document.getElementById('ex-sets-input').value, 10) || 3));
    const targetReps = document.getElementById('ex-reps-input').value.trim() || '8–10';
    const restSeconds = Math.max(15, parseInt(document.getElementById('ex-rest-input').value, 10) || 120);
    const fundamental = document.getElementById('ex-fundamental-select').value || null;
    const topBackoff = document.getElementById('ex-topbackoff-check').checked;
    const note = document.getElementById('ex-note-input').value.trim();

    if (!name) return;

    if (editId) {
      const ex = dayDef.exercises.find((item) => item.id === editId);
      if (ex) {
        ex.name = name;
        ex.sets = sets;
        ex.targetReps = targetReps;
        ex.restSeconds = restSeconds;
        ex.fundamental = fundamental;
        ex.topBackoff = topBackoff;
        ex.note = note;

        const dayLog = getDayLog(state.currentWeek, dayDef.id);
        const curSets = dayLog.exercises[ex.id];
        if (Array.isArray(curSets)) {
          while (curSets.length < sets) {
            curSets.push({ weight: '', reps: '', done: false });
          }
          while (curSets.length > sets) {
            const last = curSets[curSets.length - 1];
            if (!last.done && !String(last.weight || '').trim() && !String(last.reps || '').trim()) {
              curSets.pop();
            } else {
              break;
            }
          }
        }
      }
    } else {
      dayDef.exercises.push({
        id: `ex_custom_${Date.now()}`,
        name,
        sets,
        targetReps,
        rpe: '8',
        restSeconds,
        fundamental,
        topBackoff,
        note
      });
    }

    saveState();
    document.getElementById('exercise-dialog').close();
    renderWorkoutView();
    showToast(editId ? 'Salvato!' : 'Esercizio aggiunto!');
  });

  document.getElementById('ex-delete-btn').addEventListener('click', async () => {
    const editId = document.getElementById('ex-edit-id').value;
    if (!editId) return;
    document.getElementById('exercise-dialog').close();
    const ok = await askConfirm('Vuoi togliere questo esercizio dalla scheda?', 'Elimina');
    if (!ok) return;
    const dayDef = getDayDef();
    dayDef.exercises = dayDef.exercises.filter((item) => item.id !== editId);
    saveState();
    renderWorkoutView();
    showToast('Esercizio eliminato.');
  });

  document.getElementById('run-dialog-close').addEventListener('click', () => {
    document.getElementById('run-dialog').close();
  });
  document.getElementById('run-cancel-btn').addEventListener('click', () => {
    document.getElementById('run-dialog').close();
  });
  document.getElementById('run-min-input').addEventListener('input', updateModalRunPace);
  document.getElementById('run-km-input').addEventListener('input', updateModalRunPace);

  document.getElementById('run-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const week = Number(document.getElementById('run-edit-week').value);
    const runKey = document.getElementById('run-edit-key').value;
    const weekMeta = getWeekMeta(week);
    const defaultPlan = runKey === 'run1' ? weekMeta.run1 : weekMeta.run2;
    const planVal = document.getElementById('run-plan-input').value.trim();

    const rLog = getRunLog(week, runKey);
    rLog.customPlan = planVal && planVal !== defaultPlan ? planVal : '';
    rLog.done = document.getElementById('run-done-check').checked;
    rLog.minutes = document.getElementById('run-min-input').value.trim();
    rLog.km = document.getElementById('run-km-input').value.trim();
    rLog.notes = document.getElementById('run-notes-input').value.trim();

    saveState();
    document.getElementById('run-dialog').close();
    renderAll();
    showToast('Corsa salvata!');
  });

  // Timer controls
  document.getElementById('timer-plus-btn').addEventListener('click', () => adjustTimer(15));
  document.getElementById('timer-stop-btn').addEventListener('click', stopTimer);

  // Backup & Reset inside Settings Dialog
  document.getElementById('export-json-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hybrid-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup scaricato!');
  });

  document.getElementById('import-json-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyImportedData(JSON.parse(text));
      document.getElementById('settings-dialog').close();
    } catch {
      showToast('File non valido.');
    }
    e.target.value = '';
  });

  document.getElementById('copy-code-btn').addEventListener('click', async () => {
    try {
      const code = encodeSyncCode(state);
      const area = document.getElementById('sync-code-area');
      area.value = code;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        showToast('Codice copiato!');
      } else {
        area.select();
        showToast('Codice pronto nel riquadro.');
      }
    } catch {
      showToast('Errore nel codice.');
    }
  });

  document.getElementById('import-code-btn').addEventListener('click', () => {
    const code = document.getElementById('sync-code-area').value;
    if (!code.trim()) {
      showToast('Incolla prima un codice.');
      return;
    }
    try {
      applyImportedData(decodeSyncCode(code));
      document.getElementById('settings-dialog').close();
    } catch {
      showToast('Codice non valido.');
    }
  });

  document.getElementById('reset-program-btn').addEventListener('click', async () => {
    document.getElementById('settings-dialog').close();
    const ok = await askConfirm(
      'Ripristinare gli esercizi originali? I tuoi pesi e le corse salvate restano.',
      'Ripristina'
    );
    if (!ok) return;
    state.program = cloneDeep(DEFAULT_DAYS);
    saveState();
    renderAll();
    showToast('Scheda ripristinata!');
  });

  document.getElementById('reset-all-btn').addEventListener('click', async () => {
    document.getElementById('settings-dialog').close();
    const ok = await askConfirm('Cancellare TUTTI i dati salvati?', 'Cancella tutto');
    if (!ok) return;
    state = defaultState();
    saveState();
    renderAll();
    showToast('Tutto azzerato.');
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.theme === 'system') applyTheme();
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

setupDialogFallbacks();
initEvents();
renderAll();
