// app/js/tasks/store.js
// Warstwa danych Firebase RTDB dla zadan (tasks_v2), energii i sesji skupienia
import { db, USER_NODE } from '../core/firebase.js';
import { getTodayStr } from '../core/utils.js';

const ENERGY_TO_NUM = { low: 2, mid: 5, high: 8 };
const LEGACY_ENERGY = { priority: 'high', admin: 'mid', light: 'low', sensory: 'low' };

function numToEnergy(val) {
  if (typeof val !== 'number') return 'mid';
  if (val <= 3) return 'low';
  if (val >= 7) return 'high';
  return 'mid';
}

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

export function subscribeDayMeta(onEnergy, onFocus, onError) {
  const today = getTodayStr();
  const energyRef = db.ref(`${USER_NODE}energy/${today}`);
  const focusRef = db.ref(`${USER_NODE}focus_sessions/${today}`);

  const handleEnergy = snap => {
    const val = snap.val();
    if (val !== null) onEnergy(numToEnergy(val));
  };

  const handleFocus = snap => {
    const raw = snap.val() || {};
    const total = Object.values(raw).reduce((sum, s) => sum + (Number(s?.minutes) || 0), 0);
    onFocus(total);
  };

  energyRef.on('value', handleEnergy, onError);
  focusRef.on('value', handleFocus, onError);
  return () => {
    energyRef.off('value', handleEnergy);
    focusRef.off('value', handleFocus);
  };
}

export async function saveEnergyLevel(level) {
  const num = ENERGY_TO_NUM[level] || 5;
  await db.ref(`${USER_NODE}energy/${getTodayStr()}`).set(num);
}

export async function addTask({ title, firstStep, estMinutes, energy, status }) {
  const payload = {
    title: title.trim(),
    firstStep: (firstStep || '').trim(),
    estMinutes: Number(estMinutes) || 15,
    energy: energy || 'mid',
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

export async function logFocusMinutes(taskId, title, minutes) {
  const mins = Math.max(1, Math.round(Number(minutes) || 0));
  await db.ref(`${USER_NODE}focus_sessions/${getTodayStr()}`).push({
    taskId: taskId || '',
    title: title || 'Fokus',
    minutes: mins,
    endedAt: new Date().toISOString()
  });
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
        energy: LEGACY_ENERGY[cat] || 'mid',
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
      energy: item.energy,
      status,
      createdAt: Date.now() + idx,
      updatedAt: Date.now()
    };
  });

  if (Object.keys(updates).length > 0) {
    await baseRef.update(updates);
  }
}
