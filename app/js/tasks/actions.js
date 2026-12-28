// app/js/tasks/actions.js
// Obsluga akcji uzytkownika na zadaniach (status, edycja inline, zmniejszanie progu)
import { resolveDurationMinutes } from '../core/utils.js';
import { dismissNotification } from '../notifications/notifications.js';
import { addTask, updateTask, removeTask } from './store.js';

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
  const customValEl = document.getElementById('task-custom-val');
  const customUnitEl = document.getElementById('task-custom-unit');
  const title = titleEl?.value.trim() || '';
  if (!title) return;

  const estMinutes = resolveDurationMinutes(minsEl?.value, customValEl?.value, customUnitEl?.value);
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
      estMinutes,
      status: finalStatus
    });
    titleEl.value = '';
    if (stepEl) stepEl.value = '';
    if (customValEl) customValEl.value = '';
    if (minsEl && minsEl.value === 'custom') {
      minsEl.value = '15';
      document.getElementById('custom-time-wrap')?.classList.add('is-hidden');
    }
    titleEl.focus();
  } catch (err) {
    showFeedback(`Błąd dodawania zadania: ${err.message}`, 'error');
  }
}

async function promoteToNow(id, state) {
  const { nowTask } = getBuckets(state.tasks);
  if (nowTask && nowTask.id !== id) {
    await updateTask(nowTask.id, { status: 'today' });
  }
  await updateTask(id, { status: 'now' });
}

export async function runTaskAction({ action, id, state, renderAll, showFeedback }) {
  const { nowTask, todayTasks } = getBuckets(state.tasks);
  try {
    if (action === 'edit') { state.editId = id; return renderAll(); }
    if (action === 'cancel-edit') { state.editId = null; return renderAll(); }
    if (action === 'take-first' && todayTasks.length > 0) return await promoteToNow(todayTasks[0].id, state);
    if (action === 'start-now') return await promoteToNow(id, state);
    if (action === 'to-today') {
      if (nowTask?.id !== id && todayTasks.length >= MAX_TODAY) {
        return showFeedback('Masz już 3 zadania na dziś. Zakończ jedno lub przenieś do Kolejki.', 'warn');
      }
      return await updateTask(id, { status: 'today', completedAt: null });
    }
    if (action === 'to-backlog') return await updateTask(id, { status: 'backlog' });
    if (action === 'shrink') {
      await updateTask(id, { estMinutes: 5 });
      return showFeedback('Zmniejszono próg zadania do 5 minut.', 'info');
    }
    if (action === 'complete') {
      await updateTask(id, { status: 'done', completedAt: new Date().toISOString() });
      dismissNotification('bcore-tasks');
      return;
    }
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
      estMinutes: resolveDurationMinutes(fd.get('estMinutes'), fd.get('customVal'), fd.get('customUnit'))
    });
    state.editId = null;
    renderAll();
  } catch (err) {
    showFeedback(`Błąd edycji: ${err.message}`, 'error');
  }
}
