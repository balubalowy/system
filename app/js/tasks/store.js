// app/js/tasks/store.js
// Warstwa danych Firebase RTDB dla zadan (tasks_v2) + jednorazowy import z legacy inbox
import { db, USER_NODE } from '../core/firebase.js';

function normalizeTaskList(raw) {
  if (!raw || typeof raw !== 'object') return [];
  return Object.entries(raw)
    .map(([id, item]) => ({ id, ...item }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export function subscribeTasks(onData, onError) {
  const ref = db.ref(USER_NODE + 'tasks_v2');
  const handleVal = snap => onData(normalizeTaskList(snap.val()));
  ref.on('value', handleVal, onError);
  return () => ref.off('value', handleVal);
}

export async function addTask({ title, firstStep, estMinutes, status }) {
  const payload = {
    title: title.trim(),
    firstStep: (firstStep || '').trim(),
    estMinutes: Number(estMinutes) || 15,
    status: status || 'today',
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  await db.ref(USER_NODE + 'tasks_v2').push(payload);
}

export async function updateTask(id, patch) {
  await db.ref(`${USER_NODE}tasks_v2/${id}`).update({
    ...patch,
    updatedAt: Date.now()
  });
}

export async function removeTask(id) {
  await db.ref(`${USER_NODE}tasks_v2/${id}`).remove();
}

function parseLegacyBlock(obj, isActive) {
  const items = [];
  if (!obj || typeof obj !== 'object') return items;
  Object.entries(obj).forEach(([cat, text]) => {
    if (typeof text !== 'string') return;
    text.split('\n').forEach(line => {
      const clean = line.replace(/^[-*]\s*/, '').trim();
      if (!clean) return;
      items.push({
        title: clean,
        firstStep: '',
        estMinutes: cat === 'sensory' || cat === 'light' ? 15 : 30,
        wasActive: isActive
      });
    });
  });
  return items;
}

// Bezstratny odczyt starych wezlow inbox_active i inbox do jednorazowego importu
export async function checkLegacyInbox() {
  const [activeSnap, inboxSnap] = await Promise.all([
    db.ref(USER_NODE + 'inbox_active').once('value'),
    db.ref(USER_NODE + 'inbox').once('value')
  ]);
  const activeItems = parseLegacyBlock(activeSnap.val(), true);
  const inboxItems = parseLegacyBlock(inboxSnap.val(), false);
  return [...activeItems, ...inboxItems];
}

export async function importLegacyTasks(items) {
  const baseRef = db.ref(USER_NODE + 'tasks_v2');
  const updates = {};
  let todayAssigned = 0;

  items.forEach((item, idx) => {
    const key = baseRef.push().key;
    const status = item.wasActive && todayAssigned < 3 ? 'today' : 'backlog';
    if (status === 'today') todayAssigned++;
    updates[key] = {
      title: item.title,
      firstStep: '',
      estMinutes: item.estMinutes,
      status,
      createdAt: Date.now() + idx,
      updatedAt: Date.now()
    };
  });

  if (Object.keys(updates).length > 0) {
    await baseRef.update(updates);
  }
}
