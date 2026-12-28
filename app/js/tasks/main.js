// app/js/tasks/main.js
// Punkt wejscia Pulpitu zadan: stan, subskrypcje Firebase i podpiecie zdarzen
import { auth } from '../core/firebase.js';
import { getTodayStr } from '../core/utils.js';
import {
  subscribeTasks, subscribeDayMeta, saveEnergyLevel,
  logFocusMinutes, checkLegacyInbox, importLegacyTasks
} from './store.js';
import { createFocusTimer } from './timer.js';
import { renderNowCard, renderTodayList, renderBacklogList, renderDoneList } from './render.js';
import { getBuckets, submitNewTask, runTaskAction, submitEditForm } from './actions.js';

const state = {
  tasks: [],
  loading: true,
  energy: 'mid',
  focusMinutes: 0,
  filterMode: 'match',
  editId: null,
  legacyItems: [],
  legacyChecked: false
};

let feedbackTimer = null;
const timer = createFocusTimer({
  onTick: tState => {
    const el = document.getElementById('timer-display');
    if (el) {
      el.textContent = tState.formatted;
      el.classList.toggle('is-running', tState.running);
    }
  },
  onComplete: async mins => {
    const active = state.tasks.find(t => t.status === 'now');
    try {
      await logFocusMinutes(active?.id, active?.title, mins);
      showFeedback(`Zapisano ${mins} min skupienia.`, 'info');
    } catch (err) {
      showFeedback(`Błąd zapisu sesji skupienia: ${err.message}`, 'error');
    }
  },
  onStateChange: () => renderAll()
});

function showFeedback(text, kind = 'info') {
  const box = document.getElementById('tasks-feedback');
  if (!box) return;
  if (feedbackTimer) clearTimeout(feedbackTimer);
  box.textContent = text;
  box.className = 'state-box';
  if (kind === 'error') box.classList.add('is-error');
  if (kind === 'warn') box.classList.add('is-warn');
  feedbackTimer = setTimeout(() => box.classList.add('is-hidden'), 4500);
}

function renderSegmentedState() {
  document.querySelectorAll('#energy-selector [data-energy]').forEach(btn => {
    btn.classList.toggle('is-active', btn.getAttribute('data-energy') === state.energy);
  });
  document.querySelectorAll('#backlog-filter [data-filter]').forEach(btn => {
    btn.classList.toggle('is-active', btn.getAttribute('data-filter') === state.filterMode);
  });
}

function renderAll() {
  renderSegmentedState();
  const nowEl = document.getElementById('now-container');
  if (state.loading) {
    if (nowEl) nowEl.innerHTML = '<div class="state-box">Ładowanie zadań z Firebase...</div>';
    return;
  }

  const { nowTask, todayTasks, backlogTasks, doneTasks } = getBuckets(state.tasks);
  const todayStr = getTodayStr();
  const doneToday = doneTasks.filter(t => String(t.completedAt || '').startsWith(todayStr)).length;

  const statDone = document.getElementById('stat-done-today');
  const statFocus = document.getElementById('stat-focus-today');
  if (statDone) statDone.textContent = String(doneToday);
  if (statFocus) statFocus.textContent = `${state.focusMinutes} min`;

  renderNowCard(nowEl, document.getElementById('now-status-tag'), nowTask, timer.getState(), todayTasks.length);
  renderTodayList(document.getElementById('today-list'), document.getElementById('today-count-tag'), todayTasks, state.editId);
  renderBacklogList(
    document.getElementById('backlog-list'),
    document.getElementById('backlog-count-tag'),
    backlogTasks,
    state.filterMode,
    state.energy,
    state.editId
  );
  renderDoneList(document.getElementById('done-list'), document.getElementById('done-count-tag'), doneTasks);
  if (window.lucide) window.lucide.createIcons();
}

async function maybeOfferLegacyImport() {
  if (state.legacyChecked || state.tasks.length > 0) return;
  if (localStorage.getItem('bcore_legacy_dismissed') === '1') return;
  state.legacyChecked = true;

  try {
    const items = await checkLegacyInbox();
    if (items.length === 0) return;
    state.legacyItems = items;
    const bar = document.getElementById('legacy-import-bar');
    const txt = document.getElementById('legacy-import-text');
    if (txt) txt.textContent = `Wykryto ${items.length} zadań ze starej Zrzutni w Firebase. Przenieść je tutaj?`;
    if (bar) bar.classList.remove('is-hidden');
  } catch (err) {
    // Brak starych wezlow lub brak uprawnien - pomijamy bez bledu
  }
}

function bindTopEvents() {
  document.getElementById('capture-form')?.addEventListener('submit', e => {
    e.preventDefault();
    submitNewTask('today', state, showFeedback);
  });
  document.getElementById('btn-add-backlog')?.addEventListener('click', () => submitNewTask('backlog', state, showFeedback));

  document.getElementById('energy-selector')?.addEventListener('click', async e => {
    const btn = e.target.closest('[data-energy]');
    if (!btn) return;
    state.energy = btn.getAttribute('data-energy');
    renderAll();
    try { await saveEnergyLevel(state.energy); } catch (err) { showFeedback(`Błąd zapisu energii: ${err.message}`, 'error'); }
  });

  document.getElementById('backlog-filter')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    state.filterMode = btn.getAttribute('data-filter');
    renderAll();
  });

  document.getElementById('btn-import-legacy')?.addEventListener('click', async () => {
    try {
      await importLegacyTasks(state.legacyItems);
      document.getElementById('legacy-import-bar')?.classList.add('is-hidden');
      showFeedback(`Zaimportowano ${state.legacyItems.length} zadań.`, 'info');
    } catch (err) { showFeedback(`Błąd importu: ${err.message}`, 'error'); }
  });

  document.getElementById('btn-dismiss-legacy')?.addEventListener('click', () => {
    localStorage.setItem('bcore_legacy_dismissed', '1');
    document.getElementById('legacy-import-bar')?.classList.add('is-hidden');
  });
}

function bindDelegatedEvents() {
  const root = document.getElementById('tasks-root');
  root?.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    runTaskAction({
      action: btn.getAttribute('data-action'),
      id: btn.getAttribute('data-id'),
      btn,
      state,
      timer,
      renderAll,
      showFeedback
    });
  });

  root?.addEventListener('submit', e => {
    const form = e.target.closest('[data-edit-form]');
    if (!form) return;
    e.preventDefault();
    submitEditForm(form, state, renderAll, showFeedback);
  });
}

let started = false;
document.addEventListener('DOMContentLoaded', () => {
  bindTopEvents();
  bindDelegatedEvents();

  auth.onAuthStateChanged(user => {
    if (!user || started) return;
    started = true;
    const onErr = err => {
      state.loading = false;
      showFeedback(`Błąd połączenia z Firebase: ${err.message}`, 'error');
      renderAll();
    };
    subscribeTasks(tasks => {
      state.tasks = tasks;
      state.loading = false;
      renderAll();
      maybeOfferLegacyImport();
    }, onErr);
    subscribeDayMeta(
      energy => { state.energy = energy; renderAll(); },
      mins => { state.focusMinutes = mins; renderAll(); },
      onErr
    );
  });
});
