// app/js/tasks/render.js
// Renderowanie Pulpitu zadan: karta TERAZ, limit 3 Na dzis, kolejka i ukonczone
import { escapeHTML, formatDuration, PRESET_MINUTES } from '../core/utils.js';

function renderInlineEditForm(task) {
  const mins = Number(task.estMinutes) || 15;
  const isPreset = PRESET_MINUTES.includes(mins);
  const customUnit = mins >= 60 && mins % 60 === 0 ? 'hours' : 'mins';
  const customVal = isPreset ? '' : (customUnit === 'hours' ? mins / 60 : mins);

  const options = PRESET_MINUTES
    .map(m => `<option value="${m}" ${isPreset && mins === m ? 'selected' : ''}>${formatDuration(m)}</option>`)
    .join('');

  return `
    <form class="edit-form" data-edit-form="${task.id}">
      <input type="text" name="title" class="field-input" value="${escapeHTML(task.title)}" required maxlength="180" aria-label="Nazwa zadania">
      <div class="edit-row">
        <input type="text" name="firstStep" class="field-input" value="${escapeHTML(task.firstStep || '')}" placeholder="Pierwszy krok 2 min" maxlength="180" aria-label="Pierwszy krok">
        <select name="estMinutes" class="field-select" aria-label="Czas">
          ${options}
          <option value="custom" ${!isPreset ? 'selected' : ''}>Własny...</option>
        </select>
        <div class="custom-time-group ${isPreset ? 'is-hidden' : ''}" data-edit-custom-wrap>
          <input type="number" name="customVal" class="field-input custom-time-input mono" min="0.5" step="any" value="${customVal}" placeholder="np. 3" aria-label="Własna wartość czasu">
          <select name="customUnit" class="field-select" aria-label="Jednostka czasu">
            <option value="hours" ${customUnit === 'hours' ? 'selected' : ''}>godz.</option>
            <option value="mins" ${customUnit === 'mins' ? 'selected' : ''}>min</option>
          </select>
        </div>
      </div>
      <div class="edit-actions">
        <button type="button" class="btn btn-ghost" data-action="cancel-edit">Anuluj</button>
        <button type="submit" class="btn btn-primary">Zapisz</button>
      </div>
    </form>
  `;
}

export function renderNowCard(container, statusTag, task, todayCount) {
  if (!container) return;
  if (!task) {
    if (statusTag) statusTag.textContent = 'Wolne';
    const actionBtn = todayCount > 0
      ? '<button type="button" class="btn btn-primary" data-action="take-first">Weź pierwsze z Na dziś</button>'
      : '';
    container.innerHTML = `
      <div class="empty-cell">
        <span>Brak aktywnego zadania. Wybierz jedną rzecz, od której zaczniesz.</span>
        ${actionBtn}
      </div>
    `;
    return;
  }

  if (statusTag) statusTag.textContent = 'Aktywne';
  const stepBlock = task.firstStep
    ? `<div class="now-step"><span class="now-step-lbl">Pierwszy krok (2 min)</span>${escapeHTML(task.firstStep)}</div>`
    : `<div class="now-step"><span class="now-step-lbl">Pierwszy krok</span>Otwórz potrzebne narzędzie i zacznij od najprostszego kroku.</div>`;

  container.innerHTML = `
    <div class="now-title">${escapeHTML(task.title)}</div>
    ${stepBlock}
    <div class="now-meta">
      <span class="tag">${formatDuration(task.estMinutes)}</span>
    </div>
    <div class="now-actions">
      <button type="button" class="btn btn-ok" data-action="complete" data-id="${task.id}"><i data-lucide="check"></i> Zrobione</button>
      <button type="button" class="btn" data-action="shrink" data-id="${task.id}" title="Obniż próg wejścia do 5 minut">Zmniejsz na 5 min</button>
      <button type="button" class="btn btn-ghost" data-action="to-today" data-id="${task.id}">Odłóż na dziś</button>
    </div>
  `;
}

function buildTaskRow(task, zone, editId) {
  if (editId === task.id) {
    return `<div class="task-row">${renderInlineEditForm(task)}</div>`;
  }

  const stepHtml = task.firstStep ? `<div class="task-step">Krok: ${escapeHTML(task.firstStep)}</div>` : '';
  const isDone = zone === 'done';
  let buttons = '';

  if (zone === 'today') {
    buttons = `
      <button type="button" class="btn btn-primary" data-action="start-now" data-id="${task.id}">Teraz</button>
      <button type="button" class="btn btn-ok btn-icon" data-action="complete" data-id="${task.id}" aria-label="Zrobione" title="Zrobione"><i data-lucide="check"></i></button>
      <button type="button" class="btn btn-ghost btn-icon" data-action="edit" data-id="${task.id}" aria-label="Edytuj" title="Edytuj"><i data-lucide="pencil"></i></button>
      <button type="button" class="btn btn-ghost btn-icon" data-action="to-backlog" data-id="${task.id}" aria-label="Przenieś do kolejki" title="Do kolejki"><i data-lucide="arrow-down"></i></button>
    `;
  } else if (zone === 'backlog') {
    buttons = `
      <button type="button" class="btn" data-action="to-today" data-id="${task.id}">Na dziś</button>
      <button type="button" class="btn btn-ghost btn-icon" data-action="edit" data-id="${task.id}" aria-label="Edytuj" title="Edytuj"><i data-lucide="pencil"></i></button>
      <button type="button" class="btn btn-danger btn-icon" data-action="delete" data-id="${task.id}" aria-label="Usuń" title="Usuń"><i data-lucide="trash-2"></i></button>
    `;
  } else {
    buttons = `
      <button type="button" class="btn btn-ghost" data-action="to-today" data-id="${task.id}">Przywróć</button>
      <button type="button" class="btn btn-danger btn-icon" data-action="delete" data-id="${task.id}" aria-label="Usuń" title="Usuń"><i data-lucide="trash-2"></i></button>
    `;
  }

  return `
    <div class="task-row ${isDone ? 'is-done' : ''}">
      <div class="task-info">
        <div class="task-title">${escapeHTML(task.title)}</div>
        ${stepHtml}
        <div class="task-tags">
          <span class="tag">${formatDuration(task.estMinutes)}</span>
        </div>
      </div>
      <div class="task-btns">${buttons}</div>
    </div>
  `;
}

export function renderTodayList(container, countTag, tasks, editId) {
  if (!container) return;
  if (countTag) {
    countTag.textContent = `${tasks.length} / 3`;
    countTag.classList.toggle('is-full', tasks.length >= 3);
  }
  if (tasks.length === 0) {
    container.innerHTML = '<div class="empty-cell">Brak zadań na dziś. Dodaj maksymalnie 3 konkretne pozycje powyżej.</div>';
    return;
  }
  container.innerHTML = tasks.map(t => buildTaskRow(t, 'today', editId)).join('');
}

export function renderBacklogList(container, countTag, tasks, editId) {
  if (!container) return;
  if (countTag) countTag.textContent = String(tasks.length);
  if (tasks.length === 0) {
    container.innerHTML = '<div class="empty-cell">Kolejka jest pusta.</div>';
    return;
  }
  container.innerHTML = tasks.map(t => buildTaskRow(t, 'backlog', editId)).join('');
}

export function renderDoneList(container, countTag, tasks) {
  if (!container) return;
  const sorted = [...tasks].sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')));
  if (countTag) countTag.textContent = String(sorted.length);
  if (sorted.length === 0) {
    container.innerHTML = '<div class="empty-cell">Brak ukończonych zadań.</div>';
    return;
  }
  container.innerHTML = sorted.slice(0, 25).map(t => buildTaskRow(t, 'done', null)).join('');
}
