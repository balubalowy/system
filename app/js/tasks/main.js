// app/js/tasks/main.js
// Punkt wejscia Pulpitu zadan: stan, subskrypcje Firebase i obsluga zdarzen
import { auth } from '../core/firebase.js';
import { getTodayStr } from '../core/utils.js';
import { subscribeTasks, checkLegacyInbox, importLegacyTasks } from './store.js';
import { renderNowCard, renderTodayList, renderBacklogList, renderDoneList } from './render.js';
import { getBuckets, submitNewTask, runTaskAction, submitEditForm } from './actions.js';

const state = {
  tasks: [],
  loading: true,
  editId: null,
  legacyItems: [],
  legacyChecked: false
};

let feedbackTimer = null;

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

function renderAll() {
  const todayStr = getTodayStr();
  const dateEl = document.getElementById('today-date');
  if (dateEl) dateEl.textContent = todayStr;

  const nowEl = document.getElementById('now-container');
  if (state.loading) {
    if (nowEl) nowEl.innerHTML = '<div class="state-box">Ładowanie zadań z Firebase...</div>';
    return;
  }

  const { nowTask, todayTasks, backlogTasks, doneTasks } = getBuckets(state.tasks);
  const doneToday = doneTasks.filter(t => String(t.completedAt || '').startsWith(todayStr)).length;
  const statDone = document.getElementById('stat-done-today');
  if (statDone) statDone.textContent = String(doneToday);

  renderNowCard(nowEl, document.getElementById('now-status-tag'), nowTask, todayTasks.length);
  renderTodayList(document.getElementById('today-list'), document.getElementById('today-count-tag'), todayTasks, state.editId);
  renderBacklogList(document.getElementById('backlog-list'), document.getElementById('backlog-count-tag'), backlogTasks, state.editId);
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
    // Brak starych wezlow - pomijamy cicho
  }
}

function bindEvents() {
  document.getElementById('capture-form')?.addEventListener('submit', e => {
    e.preventDefault();
    submitNewTask('today', state, showFeedback);
  });
  document.getElementById('btn-add-backlog')?.addEventListener('click', () => submitNewTask('backlog', state, showFeedback));

  document.getElementById('task-mins')?.addEventListener('change', e => {
    const isCustom = e.target.value === 'custom';
    document.getElementById('custom-time-wrap')?.classList.toggle('is-hidden', !isCustom);
    if (isCustom) document.getElementById('task-custom-val')?.focus();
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

  const root = document.getElementById('tasks-root');
  root?.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    runTaskAction({
      action: btn.getAttribute('data-action'),
      id: btn.getAttribute('data-id'),
      state,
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

  root?.addEventListener('change', e => {
    if (e.target.name !== 'estMinutes') return;
    const form = e.target.closest('[data-edit-form]');
    const wrap = form?.querySelector('[data-edit-custom-wrap]');
    if (!wrap) return;
    const isCustom = e.target.value === 'custom';
    wrap.classList.toggle('is-hidden', !isCustom);
    if (isCustom) wrap.querySelector('input[name="customVal"]')?.focus();
  });
}

let started = false;
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  auth.onAuthStateChanged(user => {
    if (!user || started) return;
    started = true;
    subscribeTasks(
      tasks => {
        state.tasks = tasks;
        state.loading = false;
        renderAll();
        maybeOfferLegacyImport();
      },
      err => {
        state.loading = false;
        showFeedback(`Błąd połączenia z Firebase: ${err.message}`, 'error');
        renderAll();
      }
    );
  });
});
