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

function calcE1RM(weight, reps) {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  if (!Number.isFinite(reps) || reps <= 0) return weight;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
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

// ---------- State Management ----------
function defaultState() {
  return {
    version: 1,
    currentWeek: 1,
    currentDay: 'lower_a',
    currentTab: 'workout',
    theme: 'dark',
    chartLift: 'squat',
    chartMetric: 'weight',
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
    return {
      ...base,
      ...parsed,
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
    showToast('Spazio locale esaurito: esporta un backup JSON.');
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
      rpe: '',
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
      hr: '',
      rpe: '',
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
    const isLight =
      state.theme === 'light' ||
      (state.theme === 'system' && window.matchMedia('(prefers-color-scheme: light)').matches);
    metaTheme.setAttribute('content', isLight ? '#f3f5f9' : '#0b0e14');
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
  }, 2600);
}

// ---------- Rest / Mobility Timer ----------
const timerState = {
  active: false,
  paused: false,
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
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.14);
        osc.stop(ctx.currentTime + idx * 0.14 + 0.38);
      });
    }
  } catch {
    // Ignore audio block if autoplay restricted
  }
  if (navigator.vibrate) {
    navigator.vibrate([120, 80, 120]);
  }
}

function updateTimerUI() {
  const bar = document.getElementById('timer-bar');
  const labelEl = document.getElementById('timer-label');
  const clockEl = document.getElementById('timer-clock');
  const toggleBtn = document.getElementById('timer-toggle-btn');
  if (!bar) return;

  if (!timerState.active) {
    bar.hidden = true;
    return;
  }

  bar.hidden = false;
  labelEl.textContent = timerState.label;
  clockEl.textContent = formatClock(timerState.remainingSec);
  toggleBtn.textContent = timerState.paused ? 'Riprendi' : 'Pausa';
}

function tickTimer() {
  if (!timerState.active || timerState.paused) return;
  const rem = Math.ceil((timerState.endAtMs - Date.now()) / 1000);
  if (rem <= 0) {
    timerState.remainingSec = 0;
    timerState.active = false;
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
    updateTimerUI();
    playChime();
    showToast(`Timer completato: ${timerState.label}`);
  } else {
    timerState.remainingSec = rem;
    updateTimerUI();
  }
}

function startTimer(seconds, label = 'Recupero') {
  const sec = Math.max(5, Number(seconds) || 90);
  timerState.active = true;
  timerState.paused = false;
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
  if (!timerState.paused) {
    timerState.endAtMs = Date.now() + timerState.remainingSec * 1000;
  }
  updateTimerUI();
}

function toggleTimerPause() {
  if (!timerState.active) return;
  if (timerState.paused) {
    timerState.paused = false;
    timerState.endAtMs = Date.now() + timerState.remainingSec * 1000;
  } else {
    timerState.remainingSec = Math.max(0, Math.ceil((timerState.endAtMs - Date.now()) / 1000));
    timerState.paused = true;
  }
  updateTimerUI();
}

function stopTimer() {
  timerState.active = false;
  timerState.paused = false;
  clearInterval(timerState.intervalId);
  timerState.intervalId = null;
  updateTimerUI();
}

// ---------- Progression & Analysis Helpers ----------
function getPreviousTopSet(week, dayId, ex) {
  for (let w = week - 1; w >= 1; w--) {
    const dayLog = state.logs[String(w)]?.[dayId];
    const sets = dayLog?.exercises?.[ex.id];
    if (!Array.isArray(sets)) continue;
    const valid = sets.filter((s) => Number.isFinite(parseNum(s.weight)) && parseNum(s.weight) > 0);
    if (valid.length > 0) {
      const top = valid[0];
      return {
        week: w,
        weight: parseNum(top.weight),
        reps: parseNum(top.reps)
      };
    }
  }
  return null;
}

function getProgressionCue(week, dayId, ex) {
  const prev = getPreviousTopSet(week, dayId, ex);
  if (!prev) {
    if (ex.topBackoff) {
      return 'Prima registrazione: trova un Top Set a RPE 8 (2 colpi in riserva). I Back-Off si calcolano al -10%.';
    }
    return 'Prima registrazione: scegli un carico pulito nel range target lasciando 1–2 ripetizioni di margine.';
  }

  const fund = FUNDAMENTALS.find((f) => f.id === ex.fundamental);
  const wText = `${formatNum(prev.weight)} kg`;
  const rText = Number.isFinite(prev.reps) ? ` × ${formatNum(prev.reps)}` : '';

  if (ex.topBackoff && fund) {
    if (Number.isFinite(prev.reps) && prev.reps >= fund.maxReps) {
      const nextW = prev.weight + fund.incrementKg;
      return `Sett. ${prev.week}: ${wText}${rText} — Tetto raggiunto! Prova ${formatNum(nextW)} kg × ${fund.minReps}`;
    }
    if (Number.isFinite(prev.reps)) {
      return `Sett. ${prev.week}: ${wText}${rText} — Punta a ${formatNum(prev.weight)} kg × ${prev.reps + 1}`;
    }
  }

  return `Ultima volta (Sett. ${prev.week}): ${wText}${rText}`;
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

function getFundamentalBestAndHistory(fundId) {
  const history = [];
  let bestWeight = 0;
  let bestReps = 0;
  let bestE1RM = 0;
  let bestWeek = null;
  let firstWeight = null;

  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    let weekMaxW = 0;
    let weekMaxE1rm = 0;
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
          const e1 = calcE1RM(wt, rp);
          if (wt > weekMaxW || (wt === weekMaxW && (rp || 0) > weekReps)) {
            weekMaxW = wt;
            weekReps = Number.isFinite(rp) ? rp : 0;
          }
          if (e1 > weekMaxE1rm) weekMaxE1rm = e1;
          if (wt > bestWeight || (wt === bestWeight && (rp || 0) > bestReps)) {
            bestWeight = wt;
            bestReps = Number.isFinite(rp) ? rp : 0;
            bestWeek = w;
          }
          if (e1 > bestE1RM) bestE1RM = e1;
        }
      }
    }

    if (weekMaxW > 0) {
      if (firstWeight === null) firstWeight = weekMaxW;
      history.push({ week: w, weight: weekMaxW, reps: weekReps, e1rm: weekMaxE1rm });
    }
  }

  return { bestWeight, bestReps, bestE1RM, bestWeek, firstWeight, history };
}

// ---------- Rendering: Header & Nav ----------
function renderHeader() {
  const select = document.getElementById('week-select');
  if (select.options.length !== TOTAL_WEEKS) {
    select.innerHTML = RUNNING_WEEKS.map(
      (w) => `<option value="${w.week}">Sett. ${w.week}${w.deload ? ' (Scarico)' : ''}</option>`
    ).join('');
  }
  select.value = String(state.currentWeek);

  const meta = getWeekMeta();
  const sub = document.getElementById('phase-subtitle');
  sub.textContent = `${meta.phaseName} · ${state.currentWeek}/16`;

  document.getElementById('prev-week-btn').disabled = state.currentWeek <= 1;
  document.getElementById('next-week-btn').disabled = state.currentWeek >= TOTAL_WEEKS;
}

function renderNavigation() {
  const views = ['workout', 'running', 'progress', 'mobility', 'settings'];
  views.forEach((v) => {
    const section = document.getElementById(`view-${v}`);
    if (section) section.hidden = state.currentTab !== v;
  });

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === state.currentTab);
  });
}

// ---------- Rendering: Workout View ----------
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
        ? `<button type="button" class="btn btn-sm btn-secondary" data-start-timer="${item.timerSec}" data-timer-label="${escapeHtml(item.name)}">${item.timerSec}"</button>`
        : '';
      return `
        <div class="mobility-item">
          <label class="mobility-check-label">
            <input type="checkbox" data-mobility-id="${escapeHtml(item.id)}" ${checked ? 'checked' : ''}>
            <span>
              <span class="mobility-name">${escapeHtml(item.name)} · <span class="mono-badge">${escapeHtml(item.dose)}</span></span>
              <span class="mobility-cue">${escapeHtml(item.cue)}</span>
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
  if (label) label.textContent = `${doneSets}/${totalSets} completati (${pct}%)`;

  const activePillDot = document.querySelector(`.day-pill[data-day="${dayDef.id}"] .day-dot`);
  if (activePillDot) {
    activePillDot.className = 'day-dot';
    if (doneSets > 0 && doneSets >= totalSets) activePillDot.classList.add('done');
    else if (doneSets > 0) activePillDot.classList.add('partial');
  }
}

function renderWorkoutView() {
  const week = state.currentWeek;
  const weekMeta = getWeekMeta(week);
  const dayDef = getDayDef();
  const dayLog = getDayLog(week, dayDef.id);

  // Day Tabs
  const tabsEl = document.getElementById('day-tabs');
  tabsEl.innerHTML = state.program
    .map((d) => {
      const { doneSets, totalSets } = getDayCompletion(week, d);
      const dotClass =
        doneSets > 0 && doneSets >= totalSets ? 'done' : doneSets > 0 ? 'partial' : '';
      const selected = d.id === dayDef.id;
      return `
        <button type="button" role="tab" class="day-pill" data-day="${escapeHtml(d.id)}" aria-selected="${selected ? 'true' : 'false'}">
          <span class="day-dot ${dotClass}" aria-hidden="true"></span>
          <span>${escapeHtml(d.shortLabel)}</span>
        </button>
      `;
    })
    .join('');

  // Week Deload Banner
  const banner = document.getElementById('week-banner');
  if (weekMeta.deload) {
    banner.hidden = false;
    banner.innerHTML = `
      <div>
        <strong>Settimana di Scarico (Deload)</strong>
        <div class="card-muted">Dimezza Back-Off e complementari (1 Top + 1 Back-Off, 2 serie sugli accessori).</div>
      </div>
      <button type="button" class="btn btn-sm btn-secondary" id="apply-deload-btn">Adatta serie Scarico</button>
    `;
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
  }

  // Hero Card
  const { doneSets, totalSets } = getDayCompletion(week, dayDef);
  const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
  document.getElementById('day-hero-card').innerHTML = `
    <div class="day-hero-top">
      <div>
        <div class="day-hero-meta">
          <span class="pill pill-lime">${escapeHtml(dayDef.dayName)}</span>
          <span class="mono-badge">~${escapeHtml(dayDef.duration)}</span>
          ${dayDef.runKey ? '<span class="pill pill-run">+ Corsa Integrata</span>' : ''}
        </div>
        <h1 class="card-title" style="margin-top:0.45rem;font-size:1.2rem;">${escapeHtml(dayDef.title)}</h1>
        <p class="card-muted">${escapeHtml(dayDef.subtitle)}</p>
      </div>
    </div>
    <p class="card-muted" style="margin:0;">↺ ${escapeHtml(dayDef.recoveryNote)}</p>
    <div>
      <div class="card-header-row" style="margin-bottom:0.3rem;">
        <span class="field-label">Avanzamento seduta</span>
        <span class="mono-badge" id="day-progress-text">${doneSets}/${totalSets} completati (${pct}%)</span>
      </div>
      <div class="progress-track"><div class="progress-fill" id="day-progress-fill" style="width:${pct}%"></div></div>
    </div>
  `;

  // Pre-Mobility
  const preKey = dayDef.mobilityKey || 'pre_lower';
  document.getElementById('pre-mobility-title').textContent = MOBILITY_ROUTINES[preKey].title;
  renderMobilityChecklist('pre-mobility-body', 'pre-mobility-count', preKey, dayLog);

  // Exercises
  const listEl = document.getElementById('exercises-list');
  listEl.innerHTML = dayDef.exercises
    .map((ex, idx) => {
      const sets = getExerciseSets(week, dayDef.id, ex);
      const cue = getProgressionCue(week, dayDef.id, ex);
      const fundObj = FUNDAMENTALS.find((f) => f.id === ex.fundamental);

      const rowsHtml = sets
        .map((s, sIdx) => {
          const isTop = ex.topBackoff && sIdx === 0;
          const setBadge = isTop ? 'TOP' : ex.topBackoff ? `B${sIdx}` : `S${sIdx + 1}`;
          return `
            <div class="set-row ${isTop ? 'is-top' : ''} ${s.done ? 'is-done' : ''}" data-ex-id="${escapeHtml(ex.id)}" data-set-idx="${sIdx}">
              <span class="set-label">${setBadge}</span>
              <input type="text" inputmode="decimal" class="set-input" data-field="weight" value="${escapeHtml(s.weight)}" placeholder="kg" aria-label="Peso serie ${sIdx + 1} ${escapeHtml(ex.name)}">
              <input type="text" inputmode="numeric" class="set-input" data-field="reps" value="${escapeHtml(s.reps)}" placeholder="rip" aria-label="Ripetizioni serie ${sIdx + 1} ${escapeHtml(ex.name)}">
              <input type="text" inputmode="decimal" class="set-input" data-field="rpe" value="${escapeHtml(s.rpe)}" placeholder="RPE" aria-label="RPE serie ${sIdx + 1} ${escapeHtml(ex.name)}">
              <button type="button" class="set-done-btn" data-action="toggle-done" aria-pressed="${s.done ? 'true' : 'false'}" aria-label="Segna serie ${sIdx + 1} completata">
                ${s.done ? '✓' : '○'}
              </button>
            </div>
          `;
        })
        .join('');

      return `
        <article class="card exercise-card ${ex.fundamental ? 'is-fundamental' : ''}" data-ex-card="${escapeHtml(ex.id)}">
          <div class="exercise-head">
            <div class="exercise-title-block">
              <h2 class="exercise-name">
                <span>${idx + 1}. ${escapeHtml(ex.name)}</span>
                ${fundObj ? `<span class="pill pill-lime">Fondamentale</span>` : ''}
              </h2>
              <div class="exercise-sub">
                <span>Target: <strong>${sets.length} × ${escapeHtml(ex.targetReps)}</strong></span>
                ${ex.rpe ? `<span>RPE ${escapeHtml(ex.rpe)}</span>` : ''}
                <span>Rec. ${formatRestLabel(ex.restSeconds)}</span>
              </div>
            </div>
            <div class="exercise-actions-top">
              <button type="button" class="btn btn-sm btn-secondary" data-start-timer="${Number(ex.restSeconds) || 90}" data-timer-label="Rec. ${escapeHtml(ex.name)}" aria-label="Avvia timer recupero ${escapeHtml(ex.name)}">
                ⏱ ${formatRestLabel(ex.restSeconds)}
              </button>
              <button type="button" class="icon-btn" data-edit-exercise="${escapeHtml(ex.id)}" aria-label="Modifica ${escapeHtml(ex.name)}">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
              </button>
            </div>
          </div>

          <div class="hint-box">
            <span>${escapeHtml(cue)}</span>
            ${ex.topBackoff ? `<button type="button" class="btn btn-sm btn-secondary" data-apply-backoff="${escapeHtml(ex.id)}">Applica -10%</button>` : ''}
          </div>

          ${ex.note ? `<div class="note-box">${escapeHtml(ex.note)}</div>` : ''}

          <div class="sets-table">
            <div class="sets-head">
              <span style="text-align:center;">Serie</span>
              <span style="text-align:center;">Kg</span>
              <span style="text-align:center;">Rip</span>
              <span style="text-align:center;">RPE</span>
              <span style="text-align:center;">OK</span>
            </div>
            ${rowsHtml}
          </div>

          <div class="exercise-footer-row">
            <div class="btn-row">
              <button type="button" class="btn btn-sm btn-secondary" data-add-set="${escapeHtml(ex.id)}">+ Serie</button>
              <button type="button" class="btn btn-sm btn-secondary" data-remove-set="${escapeHtml(ex.id)}">- Serie</button>
            </div>
            <span class="mono-badge" data-ex-done-count="${escapeHtml(ex.id)}">${sets.filter((s) => s.done).length}/${sets.length}</span>
          </div>
        </article>
      `;
    })
    .join('');

  // Integrated Run Card
  const runSlot = document.getElementById('workout-run-slot');
  if (dayDef.runKey) {
    const rKey = dayDef.runKey;
    const planned = rKey === 'run1' ? weekMeta.run1 : weekMeta.run2;
    const zone = rKey === 'run1' ? weekMeta.run1Zone : weekMeta.run2Zone;
    const rLog = getRunLog(week, rKey);
    const displayPlan = rLog.customPlan || planned;
    const pace = calcPace(parseNum(rLog.minutes), parseNum(rLog.km));

    runSlot.innerHTML = `
      <article class="card run-card">
        <div class="card-header-row">
          <div>
            <div class="day-hero-meta">
              <span class="pill pill-run">${rKey === 'run1' ? 'Corsa 1 · Breve' : 'Corsa 2 · Lungo'}</span>
              <span class="pill pill-post">${escapeHtml(zone)}</span>
            </div>
            <p class="run-plan-text">${escapeHtml(displayPlan)}</p>
            <p class="card-muted">${escapeHtml(weekMeta.goal)}</p>
          </div>
          <button type="button" class="btn btn-sm ${rLog.done ? 'btn-run' : 'btn-secondary'}" id="inline-run-done-btn" aria-pressed="${rLog.done ? 'true' : 'false'}">
            ${rLog.done ? '✓ Fatta' : 'Segna fatta'}
          </button>
        </div>

        <div class="run-quick-grid">
          <div class="field-group">
            <label for="inline-run-min" class="field-label">Minuti</label>
            <input type="text" inputmode="decimal" id="inline-run-min" value="${escapeHtml(rLog.minutes)}" placeholder="${rKey === 'run1' ? weekMeta.run1Min : weekMeta.run2Min}">
          </div>
          <div class="field-group">
            <label for="inline-run-km" class="field-label">Km</label>
            <input type="text" inputmode="decimal" id="inline-run-km" value="${escapeHtml(rLog.km)}" placeholder="0.0">
          </div>
          <div class="field-group">
            <label for="inline-run-hr" class="field-label">FC media</label>
            <input type="text" inputmode="numeric" id="inline-run-hr" value="${escapeHtml(rLog.hr)}" placeholder="bpm">
          </div>
          <div class="field-group">
            <label for="inline-run-rpe" class="field-label">RPE (1–10)</label>
            <input type="text" inputmode="decimal" id="inline-run-rpe" value="${escapeHtml(rLog.rpe)}" placeholder="4">
          </div>
        </div>

        <div class="exercise-footer-row">
          <span class="pace-preview" id="inline-run-pace">Passo: ${escapeHtml(pace)}</span>
          <button type="button" class="btn btn-sm btn-secondary" data-open-run-modal="${week}:${rKey}">Note / Modifica piano</button>
        </div>
      </article>
    `;
  } else {
    runSlot.innerHTML = '';
  }

  // Elbow & Notes
  const elbowVal = Number(dayLog.elbowPain) || 0;
  const elbowRange = document.getElementById('elbow-range');
  elbowRange.value = String(elbowVal);
  updateElbowBadge(elbowVal);
  document.getElementById('session-notes').value = dayLog.notes || '';

  // Post Mobility
  const postKey = dayDef.postMobilityKey || 'post_lower';
  document.getElementById('post-mobility-title').textContent = MOBILITY_ROUTINES[postKey].title;
  renderMobilityChecklist('post-mobility-body', 'post-mobility-count', postKey, dayLog);
}

function updateElbowBadge(val) {
  const badge = document.getElementById('elbow-badge');
  const readout = document.getElementById('elbow-value-readout');
  readout.textContent = String(val);
  badge.className = 'pill';
  if (val <= 2) {
    badge.classList.add('pill-ok');
    badge.textContent = `${val}/10 OK`;
  } else if (val === 3) {
    badge.classList.add('pill-warn');
    badge.textContent = `${val}/10 Attenzione`;
  } else {
    badge.classList.add('pill-danger');
    badge.textContent = `${val}/10 Adatta prese`;
  }
}

// ---------- Rendering: Running View ----------
function renderRunningView() {
  let completedRuns = 0;
  let totalKm = 0;
  let totalMinutes = 0;

  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    ['run1', 'run2'].forEach((rk) => {
      const log = state.runLogs[String(w)]?.[rk];
      if (log?.done) completedRuns++;
      const km = parseNum(log?.km);
      const min = parseNum(log?.minutes);
      if (Number.isFinite(km) && km > 0) totalKm += km;
      if (Number.isFinite(min) && min > 0) totalMinutes += min;
    });
  }

  const pct = Math.round((completedRuns / 32) * 100);
  document.getElementById('running-hero').innerHTML = `
    <div class="card-header-row">
      <div>
        <span class="pill pill-run">Piano 16 Settimane</span>
        <h1 class="card-title" style="margin-top:0.4rem;font-size:1.2rem;">Da 0 a 10 km Fluidi</h1>
        <p class="card-muted">Se il respiro diventa affannoso nelle prime 6 settimane, rallenta o aggiungi 30–60" di cammino.</p>
      </div>
      <span class="mono-badge">${completedRuns}/32 corse</span>
    </div>
    <div class="progress-track" style="margin-bottom:0.75rem;">
      <div class="progress-fill run" style="width:${pct}%"></div>
    </div>
    <div class="pr-grid">
      <div class="pr-card">
        <span class="pr-name">Distanza totale</span>
        <span class="pr-value" style="color:var(--sky);">${formatNum(totalKm)} km</span>
      </div>
      <div class="pr-card">
        <span class="pr-name">Tempo totale</span>
        <span class="pr-value" style="color:var(--sky);">${Math.round(totalMinutes)} min</span>
      </div>
      <div class="pr-card">
        <span class="pr-name">Settimana attiva</span>
        <span class="pr-value" style="color:var(--sky);">${state.currentWeek}/16</span>
      </div>
    </div>
  `;

  document.getElementById('running-zones-body').innerHTML = `
    <div class="zones-grid">
      ${RUNNING_ZONES.map(
        (z) => `
        <div class="zone-item">
          <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
            <strong>${escapeHtml(z.zone)}</strong>
            <span class="mono-badge">${escapeHtml(z.fc)} · ${escapeHtml(z.rpe)}</span>
          </div>
          <p class="card-muted" style="margin-top:0.25rem;">${escapeHtml(z.talkTest)}</p>
        </div>
      `
      ).join('')}
    </div>
  `;

  // Group by 4 phases
  const phases = [
    { id: 1, title: 'Fase 1 (Sett. 1–4) · Adattamento Tendineo' },
    { id: 2, title: 'Fase 2 (Sett. 5–8) · Corsa Continua verso i 5 km' },
    { id: 3, title: 'Fase 3 (Sett. 9–12) · Costruzione 5 → 8 km' },
    { id: 4, title: 'Fase 4 (Sett. 13–16) · Obiettivo 10 km Fluidi' }
  ];

  document.getElementById('running-phases-list').innerHTML = phases
    .map((phase) => {
      const weeks = RUNNING_WEEKS.filter((w) => w.phase === phase.id);
      return `
        <article class="card">
          <h2 class="card-title" style="margin-bottom:0.75rem;">${escapeHtml(phase.title)}</h2>
          <div class="stack-md">
            ${weeks
              .map((w) => {
                const r1 = getRunLog(w.week, 'run1');
                const r2 = getRunLog(w.week, 'run2');
                const r1Text = r1.customPlan || w.run1;
                const r2Text = r2.customPlan || w.run2;
                const r1Pace = calcPace(parseNum(r1.minutes), parseNum(r1.km));
                const r2Pace = calcPace(parseNum(r2.minutes), parseNum(r2.km));
                return `
                  <div class="run-week-row ${w.week === state.currentWeek ? 'is-current' : ''}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                      <strong>Settimana ${w.week} ${w.deload ? '<span class="pill pill-warn">Scarico</span>' : ''}</strong>
                      <span class="card-muted" style="margin:0;">${escapeHtml(w.goal)}</span>
                    </div>
                    <div class="run-slot-grid">
                      <button type="button" class="run-slot-btn ${r1.done ? 'is-done' : ''}" data-open-run-modal="${w.week}:run1">
                        <div style="display:flex;justify-content:space-between;width:100%;">
                          <span class="pill pill-run">Mar · Corsa 1 (${escapeHtml(w.run1Zone)})</span>
                          <span class="mono-badge">${r1.done ? '✓ Fatta' : 'Da fare'}</span>
                        </div>
                        <strong style="font-size:0.9rem;">${escapeHtml(r1Text)}</strong>
                        <span class="card-muted" style="margin:0;">${r1.km || r1.minutes ? `${r1.minutes || '—'}' · ${r1.km || '—'} km · ${r1Pace}` : 'Tocca per registrare o modificare'}</span>
                      </button>

                      <button type="button" class="run-slot-btn ${r2.done ? 'is-done' : ''}" data-open-run-modal="${w.week}:run2">
                        <div style="display:flex;justify-content:space-between;width:100%;">
                          <span class="pill pill-run">Sab · Corsa 2 (${escapeHtml(w.run2Zone)})</span>
                          <span class="mono-badge">${r2.done ? '✓ Fatta' : 'Da fare'}</span>
                        </div>
                        <strong style="font-size:0.9rem;">${escapeHtml(r2Text)}</strong>
                        <span class="card-muted" style="margin:0;">${r2.km || r2.minutes ? `${r2.minutes || '—'}' · ${r2.km || '—'} km · ${r2Pace}` : 'Tocca per registrare o modificare'}</span>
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

// ---------- Rendering: Progress View ----------
function renderLineChartSVG(points, metric) {
  const width = 560;
  const height = 210;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  if (!points.length) {
    return `<p class="card-muted">Registra almeno un allenamento per questo esercizio per vedere il grafico settimanale.</p>`;
  }

  const values = points.map((p) => (metric === 'e1rm' ? p.e1rm : p.weight));
  const minVal = Math.max(0, Math.floor(Math.min(...values) * 0.9));
  const maxVal = Math.ceil(Math.max(...values) * 1.08) || 100;
  const span = Math.max(5, maxVal - minVal);

  const xPos = (w) => padL + ((w - 1) / (TOTAL_WEEKS - 1)) * innerW;
  const yPos = (v) => padT + innerH - ((v - minVal) / span) * innerH;

  const coords = points.map((p) => {
    const val = metric === 'e1rm' ? p.e1rm : p.weight;
    return { x: xPos(p.week), y: yPos(val), val, week: p.week };
  });

  const polylinePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = padT + innerH * (1 - ratio);
      const label = Math.round(minVal + span * ratio);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="var(--muted)" font-size="10" font-family="var(--font-mono)">${label}</text>
      `;
    })
    .join('');

  const weekTicks = [1, 4, 8, 12, 16]
    .map(
      (w) => `
      <text x="${xPos(w)}" y="${height - 8}" text-anchor="middle" fill="var(--muted)" font-size="10" font-family="var(--font-mono)">S${w}</text>
    `
    )
    .join('');

  const dots = coords
    .map(
      (c) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="var(--lime)" stroke="var(--bg)" stroke-width="2" />
      <text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="10" font-family="var(--font-mono)">${formatNum(c.val)}</text>
    `
    )
    .join('');

  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafico progressione carichi">
      ${gridLines}
      ${weekTicks}
      ${coords.length > 1 ? `<polyline fill="none" stroke="var(--lime)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polylinePts}" />` : ''}
      ${dots}
    </svg>
  `;
}

function renderRunChartSVG() {
  const width = 560;
  const height = 190;
  const padL = 36;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const data = RUNNING_WEEKS.map((w) => {
    const r1 = state.runLogs[String(w.week)]?.run1;
    const r2 = state.runLogs[String(w.week)]?.run2;
    const km = (parseNum(r1?.km) || 0) + (parseNum(r2?.km) || 0);
    const min = (parseNum(r1?.minutes) || 0) + (parseNum(r2?.minutes) || 0);
    return { week: w.week, km, min };
  });

  const hasKm = data.some((d) => d.km > 0);
  const useMetric = hasKm ? 'km' : 'min';
  const maxVal = Math.max(hasKm ? 15 : 90, ...data.map((d) => d[useMetric]));
  const barSlot = innerW / TOTAL_WEEKS;
  const barW = Math.max(10, barSlot - 6);

  const bars = data
    .map((d, i) => {
      const val = d[useMetric];
      const h = val > 0 ? Math.max(4, (val / maxVal) * innerH) : 2;
      const x = padL + i * barSlot + 3;
      const y = padT + innerH - h;
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${val > 0 ? 'var(--sky)' : 'var(--surface-3)'}" />
        ${val > 0 ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="9" font-family="var(--font-mono)">${formatNum(val)}</text>` : ''}
        <text x="${(x + barW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">${d.week}</text>
      `;
    })
    .join('');

  return `
    <div class="card-muted" style="margin-bottom:0.4rem;">Metrica mostrata: <strong>${hasKm ? 'Chilometri settimanali (km)' : 'Minuti settimanali (inserisci i km per vedere la distanza)'}</strong></div>
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafico volume corsa settimanale">
      <line x1="${padL}" y1="${padT + innerH}" x2="${width - padR}" y2="${padT + innerH}" stroke="var(--border)" />
      ${bars}
    </svg>
  `;
}

function renderProgressView() {
  // PR Grid
  document.getElementById('pr-grid').innerHTML = FUNDAMENTALS.map((f) => {
    const stats = getFundamentalBestAndHistory(f.id);
    const delta =
      stats.firstWeight && stats.bestWeight > stats.firstWeight
        ? `+${formatNum(stats.bestWeight - stats.firstWeight)} kg vs S1`
        : stats.bestWeek
          ? `Sett. ${stats.bestWeek}`
          : 'Nessun dato';

    return `
      <div class="pr-card">
        <span class="pr-name">${escapeHtml(f.label)}</span>
        <span class="pr-value">${stats.bestWeight ? `${formatNum(stats.bestWeight)} kg` : '—'}</span>
        <span class="pr-sub">${stats.bestWeight ? `e1RM ~${formatNum(stats.bestE1RM)} kg · ${delta}` : 'Registra un Top Set'}</span>
      </div>
    `;
  }).join('');

  // Chart Select
  const liftSelect = document.getElementById('chart-lift-select');
  if (liftSelect.options.length !== FUNDAMENTALS.length) {
    liftSelect.innerHTML = FUNDAMENTALS.map(
      (f) => `<option value="${f.id}">${escapeHtml(f.label)}</option>`
    ).join('');
  }
  liftSelect.value = state.chartLift || 'squat';

  document.querySelectorAll('[data-metric]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.metric === state.chartMetric);
  });

  const liftStats = getFundamentalBestAndHistory(state.chartLift || 'squat');
  document.getElementById('strength-chart-wrap').innerHTML = renderLineChartSVG(
    liftStats.history,
    state.chartMetric
  );

  // Run Chart
  document.getElementById('run-chart-wrap').innerHTML = renderRunChartSVG();

  // Consistency 16-week grid
  document.getElementById('consistency-grid').innerHTML = RUNNING_WEEKS.map((w) => {
    const liftDots = state.program
      .map((d) => {
        const { doneSets } = getDayCompletion(w.week, d);
        return `<span class="mini-dot ${doneSets > 0 ? 'done-lift' : ''}" title="${escapeHtml(d.dayName)}"></span>`;
      })
      .join('');
    const r1Done = state.runLogs[String(w.week)]?.run1?.done;
    const r2Done = state.runLogs[String(w.week)]?.run2?.done;
    let maxElbow = 0;
    state.program.forEach((d) => {
      const ep = Number(state.logs[String(w.week)]?.[d.id]?.elbowPain) || 0;
      if (ep > maxElbow) maxElbow = ep;
    });

    return `
      <div class="week-cell">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>S${w.week}</strong>
          <span style="color:${maxElbow >= 4 ? 'var(--red)' : maxElbow === 3 ? 'var(--amber)' : 'var(--muted)'};">${maxElbow > 0 ? `G:${maxElbow}` : ''}</span>
        </div>
        <div class="week-cell-dots">${liftDots}</div>
        <div class="week-cell-dots">
          <span class="mini-dot ${r1Done ? 'done-run' : ''}" title="Corsa 1"></span>
          <span class="mini-dot ${r2Done ? 'done-run' : ''}" title="Corsa 2"></span>
        </div>
      </div>
    `;
  }).join('');
}

// ---------- Rendering: Mobility & Rules View ----------
function renderMobilityView() {
  const keys = ['pre_lower', 'pre_upper', 'post_lower', 'post_upper'];
  document.getElementById('mobility-full-list').innerHTML = keys
    .map((key) => {
      const r = MOBILITY_ROUTINES[key];
      return `
        <article class="card">
          <div class="card-header-row">
            <div>
              <span class="pill ${key.startsWith('pre') ? 'pill-mobility' : 'pill-post'}">${escapeHtml(r.badge)}</span>
              <h2 class="card-title" style="margin-top:0.4rem;">${escapeHtml(r.title)}</h2>
            </div>
          </div>
          <div class="stack-md" style="gap:0.5rem;">
            ${r.items
              .map(
                (item) => `
              <div class="mobility-item">
                <div>
                  <span class="mobility-name">${escapeHtml(item.name)} · <span class="mono-badge">${escapeHtml(item.dose)}</span></span>
                  <span class="mobility-cue">${escapeHtml(item.cue)}</span>
                </div>
                ${
                  item.timerSec
                    ? `<button type="button" class="btn btn-sm btn-secondary" data-start-timer="${item.timerSec}" data-timer-label="${escapeHtml(item.name)}">⏱ ${item.timerSec}"</button>`
                    : ''
                }
              </div>
            `
              )
              .join('')}
          </div>
        </article>
      `;
    })
    .join('');

  document.getElementById('hybrid-rules-list').innerHTML = HYBRID_RULES.map(
    (rule) => `
      <div class="rule-box">
        <h3>${escapeHtml(rule.title)}</h3>
        <p>${escapeHtml(rule.body)}</p>
      </div>
    `
  ).join('');
}

// ---------- Full Render ----------
function renderAll() {
  applyTheme();
  renderHeader();
  renderNavigation();
  if (state.currentTab === 'workout') renderWorkoutView();
  else if (state.currentTab === 'running') renderRunningView();
  else if (state.currentTab === 'progress') renderProgressView();
  else if (state.currentTab === 'mobility') renderMobilityView();
}

// ---------- Dialog Helpers (Modern Web Guidance) ----------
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

  document.getElementById('ex-dialog-title').textContent = ex
    ? 'Modifica Esercizio'
    : `Nuovo Esercizio (${dayDef.dayName})`;
  document.getElementById('ex-edit-id').value = ex ? ex.id : '';
  document.getElementById('ex-name-input').value = ex ? ex.name : '';
  document.getElementById('ex-sets-input').value = ex ? String(ex.sets) : '3';
  document.getElementById('ex-reps-input').value = ex ? ex.targetReps : '8–10';
  document.getElementById('ex-rpe-input').value = ex ? ex.rpe || '' : '8';
  document.getElementById('ex-rest-input').value = ex ? String(ex.restSeconds || 120) : '120';
  document.getElementById('ex-fundamental-select').value = ex?.fundamental || '';
  document.getElementById('ex-topbackoff-check').checked = Boolean(ex?.topBackoff);
  document.getElementById('ex-note-input').value = ex?.note || '';

  const deleteBtn = document.getElementById('ex-delete-btn');
  deleteBtn.hidden = !ex;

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
  document.getElementById('run-hr-input').value = rLog.hr || '';
  document.getElementById('run-rpe-input').value = rLog.rpe || '';
  document.getElementById('run-notes-input').value = rLog.notes || '';
  updateModalRunPace();

  document.getElementById('run-dialog').showModal();
}

function updateModalRunPace() {
  const min = parseNum(document.getElementById('run-min-input').value);
  const km = parseNum(document.getElementById('run-km-input').value);
  document.getElementById('run-pace-preview').textContent = `Passo stimato: ${calcPace(min, km)}`;
}

// ---------- Automations ----------
function applyAutoBackoff(week, dayId, ex, forceOverwrite = false) {
  const sets = getExerciseSets(week, dayId, ex);
  const topW = parseNum(sets[0]?.weight);
  if (!Number.isFinite(topW) || topW <= 0) {
    if (forceOverwrite) showToast('Inserisci prima il carico nella serie TOP.');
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
  showToast('Volume di Scarico applicato a questa seduta.');
}

// ---------- Backup & Sync ----------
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
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json);
}

function applyImportedData(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.program)) {
    throw new Error('Formato backup non valido');
  }
  state = {
    ...defaultState(),
    ...data
  };
  saveState();
  renderAll();
  showToast('Dati importati con successo!');
}

// ---------- Event Bindings ----------
function initEvents() {
  // Week Navigation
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

  // Main Navigation (Desktop + Mobile)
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
        showToast('Back-off (-10%) aggiornato!');
      }
      return;
    }

    const addSetBtn = e.target.closest('[data-add-set]');
    if (addSetBtn) {
      const ex = getDayDef().exercises.find((item) => item.id === addSetBtn.dataset.addSet);
      if (ex) {
        const sets = getExerciseSets(state.currentWeek, state.currentDay, ex);
        const last = sets[sets.length - 1] || { weight: '', reps: '' };
        sets.push({ weight: last.weight, reps: last.reps, rpe: '', done: false });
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
          doneBtn.textContent = sets[sIdx].done ? '✓' : '○';
          const countEl = document.querySelector(`[data-ex-done-count="${exId}"]`);
          if (countEl) countEl.textContent = `${sets.filter((s) => s.done).length}/${sets.length}`;
          saveState();
          updateDayProgressOnly();
          if (sets[sIdx].done && sIdx < sets.length - 1) {
            startTimer(ex.restSeconds || 90, `Rec. ${ex.name}`);
          }
        }
      }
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

    const metricBtn = e.target.closest('[data-metric]');
    if (metricBtn) {
      state.chartMetric = metricBtn.dataset.metric;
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

  // Set Inputs + Mobility Checkboxes + Inline Run Inputs
  const mainEl = document.getElementById('main-content');
  mainEl.addEventListener('input', (e) => {
    const target = e.target;

    // Set input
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

    // Inline Run inputs
    if (['inline-run-min', 'inline-run-km', 'inline-run-hr', 'inline-run-rpe'].includes(target.id)) {
      const dayDef = getDayDef();
      if (!dayDef.runKey) return;
      const rLog = getRunLog(state.currentWeek, dayDef.runKey);
      if (target.id === 'inline-run-min') rLog.minutes = target.value;
      if (target.id === 'inline-run-km') rLog.km = target.value;
      if (target.id === 'inline-run-hr') rLog.hr = target.value;
      if (target.id === 'inline-run-rpe') rLog.rpe = target.value;
      saveState();
      const paceEl = document.getElementById('inline-run-pace');
      if (paceEl) paceEl.textContent = `Passo: ${calcPace(parseNum(rLog.minutes), parseNum(rLog.km))}`;
      return;
    }

    // Elbow slider
    if (target.id === 'elbow-range') {
      const val = Number(target.value) || 0;
      const dayLog = getDayLog(state.currentWeek, state.currentDay);
      dayLog.elbowPain = val;
      updateElbowBadge(val);
      saveState();
      return;
    }

    // Session notes
    if (target.id === 'session-notes') {
      const dayLog = getDayLog(state.currentWeek, state.currentDay);
      dayLog.notes = target.value;
      saveState();
    }
  });

  // Auto-calculate Back-off on Top Set blur/change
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

  // Add Exercise Button
  document.getElementById('add-exercise-btn').addEventListener('click', () => {
    openExerciseModal(null);
  });

  // Exercise Modal Submit & Actions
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
    const rpe = document.getElementById('ex-rpe-input').value.trim();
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
        ex.rpe = rpe;
        ex.restSeconds = restSeconds;
        ex.fundamental = fundamental;
        ex.topBackoff = topBackoff;
        ex.note = note;

        const dayLog = getDayLog(state.currentWeek, dayDef.id);
        const curSets = dayLog.exercises[ex.id];
        if (Array.isArray(curSets)) {
          while (curSets.length < sets) {
            curSets.push({ weight: '', reps: '', rpe: '', done: false });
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
        rpe,
        restSeconds,
        fundamental,
        topBackoff,
        note
      });
    }

    saveState();
    document.getElementById('exercise-dialog').close();
    renderWorkoutView();
    showToast(editId ? 'Esercizio aggiornato.' : 'Esercizio aggiunto!');
  });

  document.getElementById('ex-delete-btn').addEventListener('click', async () => {
    const editId = document.getElementById('ex-edit-id').value;
    if (!editId) return;
    document.getElementById('exercise-dialog').close();
    const ok = await askConfirm('Vuoi eliminare questo esercizio dalla scheda?', 'Elimina');
    if (!ok) return;
    const dayDef = getDayDef();
    dayDef.exercises = dayDef.exercises.filter((item) => item.id !== editId);
    saveState();
    renderWorkoutView();
    showToast('Esercizio rimosso.');
  });

  // Run Modal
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
    rLog.hr = document.getElementById('run-hr-input').value.trim();
    rLog.rpe = document.getElementById('run-rpe-input').value.trim();
    rLog.notes = document.getElementById('run-notes-input').value.trim();

    saveState();
    document.getElementById('run-dialog').close();
    renderAll();
    showToast('Corsa salvata!');
  });

  // Progress Lift Select
  document.getElementById('chart-lift-select').addEventListener('change', (e) => {
    state.chartLift = e.target.value;
    saveState();
    renderProgressView();
  });

  // Timer Controls
  document.getElementById('timer-minus-btn').addEventListener('click', () => adjustTimer(-15));
  document.getElementById('timer-plus-btn').addEventListener('click', () => adjustTimer(15));
  document.getElementById('timer-toggle-btn').addEventListener('click', toggleTimerPause);
  document.getElementById('timer-stop-btn').addEventListener('click', stopTimer);

  // Backup & Reset Controls
  document.getElementById('export-json-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hybrid-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON scaricato.');
  });

  document.getElementById('import-json-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyImportedData(JSON.parse(text));
    } catch {
      showToast('File JSON non valido.');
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
        showToast('Codice copiato negli appunti!');
      } else {
        area.select();
        showToast('Codice generato: copialo dal riquadro.');
      }
    } catch {
      showToast('Errore nella generazione del codice.');
    }
  });

  document.getElementById('import-code-btn').addEventListener('click', () => {
    const code = document.getElementById('sync-code-area').value;
    if (!code.trim()) {
      showToast('Incolla prima un codice nel riquadro.');
      return;
    }
    try {
      applyImportedData(decodeSyncCode(code));
    } catch {
      showToast('Codice non valido o corrotto.');
    }
  });

  document.getElementById('reset-program-btn').addEventListener('click', async () => {
    const ok = await askConfirm(
      'Ripristinare gli esercizi originali della scheda? I tuoi pesi e le corse registrate resteranno salvati.',
      'Ripristina Scheda'
    );
    if (!ok) return;
    state.program = cloneDeep(DEFAULT_DAYS);
    saveState();
    renderAll();
    showToast('Scheda originale ripristinata.');
  });

  document.getElementById('reset-all-btn').addEventListener('click', async () => {
    const ok = await askConfirm(
      'Cancellare TUTTI i dati (allenamenti, corse e modifiche)? Operazione irreversibile.',
      'Cancella Tutto'
    );
    if (!ok) return;
    state = defaultState();
    saveState();
    renderAll();
    showToast('Tutti i dati sono stati azzerati.');
  });

  // React to OS theme change if set to 'system'
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (state.theme === 'system') applyTheme();
  });
}

// ---------- Service Worker & Boot ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

setupDialogFallbacks();
initEvents();
renderAll();
