// app/js/tasks/actions.js
// Obsluga akcji uzytkownika na zadaniach (zmiana statusu, edycja, zmniejszanie progu)
import { dismissNotification } from '../notifications/notifications.js';
import { addTask, updateTask, removeTask, logFocusMinutes } from './store.js';

export const MAX_TODAY = 3;

export function getBuckets(tasks) {
  return {
    nowTask: tasks.find(t => t.status === 'now') || null,
    todayTasks: tasks.filter(t => t.status === 'today'),
    backlogTasks: tasks.filter(t => t.status === 'backlog'),
    doneTasks: tasks.filter(t => t.status === 'done')
  };
}

export async function submitNewTask(targetStatus, state, showFeedback) {
  const titleEl = document.getElementById('task-title');
  const stepEl = document.getElementById('task-step');
  const minsEl = document.getElementById('task-mins');
  const energyEl = document.getElementById('task-energy');
  const title = titleEl?.value.trim() || '';
  if (!title) return;

  const { todayTasks } = getBuckets(state.tasks);
  let finalStatus = targetStatus;
  if (finalStatus === 'today' && todayTasks.length >= MAX_TODAY) {
    finalStatus = 'backlog';
    showFeedback('Limit 3 zadań na dziś jest pełny - zapisano w Kolejce.', 'warn');
  }

  try {
    await addTask({
      title,
      firstStep: stepEl?.value || '',
      estMinutes: minsEl?.value || 15,
      energy: energyEl?.value || 'mid',
      status: finalStatus
    });
    titleEl.value = '';
    if (stepEl) stepEl.value = '';
    titleEl.focus();
  } catch (err) {
    showFeedback(`Błąd dodawania zadania: ${err.message}`, 'error');
  }
}

async function promoteToNow(id, state, timer) {
  const { nowTask } = getBuckets(state.tasks);
  if (nowTask && nowTask.id !== id) {
    await updateTask(nowTask.id, { status: 'today' });
  }
  const target = state.tasks.find(t => t.id === id);
  await updateTask(id, { status: 'now' });
  timer.setMinutes(target?.estMinutes || 15);
}

async function completeTask(id, state, timer) {
  const { nowTask } = getBuckets(state.tasks);
  if (nowTask?.id === id) {
    const spent = timer.consumeElapsedMinutes();
    if (spent >= 1) await logFocusMinutes(id, nowTask.title, spent);
  }
  await updateTask(id, { status: 'done', completedAt: new Date().toISOString() });
  dismissNotification('bcore-tasks');
}

export async function runTaskAction({ action, id, btn, state, timer, renderAll, showFeedback }) {
  const { nowTask, todayTasks } = getBuckets(state.tasks);
  try {
    if (action === 'timer-preset') return timer.setMinutes(btn.getAttribute('data-mins'));
    if (action === 'timer-toggle') return timer.toggle();
    if (action === 'timer-reset') return timer.reset();
    if (action === 'edit') { state.editId = id; return renderAll(); }
    if (action === 'cancel-edit') { state.editId = null; return renderAll(); }
    if (action === 'take-first' && todayTasks.length > 0) return await promoteToNow(todayTasks[0].id, state, timer);
    if (action === 'start-now') return await promoteToNow(id, state, timer);
    if (action === 'to-today') {
      if (nowTask?.id !== id && todayTasks.length >= MAX_TODAY) {
        return showFeedback('Masz już 3 zadania na dziś. Zakończ jedno lub przenieś do Kolejki.', 'warn');
      }
      return await updateTask(id, { status: 'today', completedAt: null });
    }
    if (action === 'to-backlog') return await updateTask(id, { status: 'backlog' });
    if (action === 'shrink') {
      await updateTask(id, { estMinutes: 5, energy: 'low' });
      timer.setMinutes(5);
      return showFeedback('Zmniejszono próg zadania do 5 minut.', 'info');
    }
    if (action === 'complete') return await completeTask(id, state, timer);
    if (action === 'delete') return await removeTask(id);
  } catch (err) {
    showFeedback(`Błąd operacji: ${err.message}`, 'error');
  }
}

export async function submitEditForm(form, state, renderAll, showFeedback) {
  const id = form.getAttribute('data-edit-form');
  const fd = new FormData(form);
  const title = String(fd.get('title') || '').trim();
  if (!title) return;

  try {
    await updateTask(id, {
      title,
      firstStep: String(fd.get('firstStep') || '').trim(),
      estMinutes: Number(fd.get('estMinutes')) || 15,
      energy: String(fd.get('energy') || 'mid')
    });
    state.editId = null;
    renderAll();
  } catch (err) {
    showFeedback(`Błąd edycji: ${err.message}`, 'error');
  }
}
