// app/js/tasks/render.js
// Renderowanie Pulpitu zadan: karta TERAZ, limit 3 Na dzis, kolejka i ukonczone
import { escapeHTML } from '../core/utils.js';

const ENERGY_LABEL = { low: 'Niska', mid: 'Średnia', high: 'Wysoka' };
const ENERGY_RANK = { low: 1, mid: 2, high: 3 };

function renderEnergyTag(energy) {
  const key = ENERGY_LABEL[energy] ? energy : 'mid';
  return `<span class="tag tag-${key}">${ENERGY_LABEL[key]}</span>`;
}

function renderInlineEditForm(task) {
  return `
    <form class="edit-form" data-edit-form="${task.id}">
      <input type="text" name="title" class="field-input" value="${escapeHTML(task.title)}" required maxlength="180" aria-label="Nazwa zadania">
      <div class="edit-row">
        <input type="text" name="firstStep" class="field-input" value="${escapeHTML(task.firstStep || '')}" placeholder="Pierwszy krok 2 min" maxlength="180" aria-label="Pierwszy krok">
        <select name="estMinutes" class="field-select" aria-label="Czas">
          ${[5, 15, 30, 60].map(m => `<option value="${m}" ${Number(task.estMinutes) === m ? 'selected' : ''}>${m} min</option>`).join('')}
        </select>
        <select name="energy" class="field-select" aria-label="Energia">
          <option value="low" ${task.energy === 'low' ? 'selected' : ''}>Niska</option>
          <option value="mid" ${task.energy === 'mid' ? 'selected' : ''}>Średnia</option>
          <option value="high" ${task.energy === 'high' ? 'selected' : ''}>Wysoka</option>
        </select>
      </div>
      <div class="edit-actions">
        <button type="button" class="btn btn-ghost" data-action="cancel-edit">Anuluj</button>
        <button type="submit" class="btn btn-primary">Zapisz</button>
      </div>
    </form>
  `;
}

export function renderNowCard(container, statusTag, task, timerState, todayCount) {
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

  if (statusTag) statusTag.textContent = timerState.running ? 'W toku' : 'Aktywne';
  const stepBlock = task.firstStep
    ? `<div class="now-step"><span class="now-step-lbl">Pierwszy krok (2 min)</span>${escapeHTML(task.firstStep)}</div>`
    : `<div class="now-step"><span class="now-step-lbl">Pierwszy krok</span>Otwórz potrzebne narzędzie i pracuj 5 minut bez oceniania efektu.</div>`;

  const presets = [5, 15, 25].map(m => {
    const active = timerState.presetMinutes === m ? 'is-active' : '';
    return `<button type="button" class="seg-item ${active}" data-action="timer-preset" data-mins="${m}">${m}m</button>`;
  }).join('');

  container.innerHTML = `
    <div class="now-title">${escapeHTML(task.title)}</div>
    ${stepBlock}
    <div class="now-meta">
      <span class="tag">${Number(task.estMinutes) || 15} min</span>
      ${renderEnergyTag(task.energy)}
    </div>
    <div class="timer-bar">
      <span id="timer-display" class="timer-display ${timerState.running ? 'is-running' : ''}">${timerState.formatted}</span>
      <div class="timer-controls">
        <div class="seg" role="group" aria-label="Długość bloku">${presets}</div>
        <button type="button" class="btn btn-primary" data-action="timer-toggle">${timerState.running ? 'Pauza' : 'Start'}</button>
        <button type="button" class="btn btn-ghost" data-action="timer-reset">Reset</button>
      </div>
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
          <span class="tag">${Number(task.estMinutes) || 15} min</span>
          ${renderEnergyTag(task.energy)}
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

export function renderBacklogList(container, countTag, tasks, filterMode, currentEnergy, editId) {
  if (!container) return;
  const maxRank = ENERGY_RANK[currentEnergy] || 2;
  const filtered = filterMode === 'match'
    ? tasks.filter(t => (ENERGY_RANK[t.energy] || 2) <= maxRank)
    : tasks;

  if (countTag) {
    countTag.textContent = filterMode === 'match' ? `${filtered.length} / ${tasks.length}` : String(tasks.length);
  }
  if (filtered.length === 0) {
    const msg = tasks.length === 0
      ? 'Kolejka jest pusta.'
      : 'Brak zadań w kolejce dla wybranego poziomu energii. Przełącz filtr na Wszystkie.';
    container.innerHTML = `<div class="empty-cell">${msg}</div>`;
    return;
  }
  container.innerHTML = filtered.map(t => buildTaskRow(t, 'backlog', editId)).join('');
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
