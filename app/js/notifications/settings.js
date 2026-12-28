// app/js/notifications/settings.js - Ustawienia powiadomien Push (zadania + wydatki)
import { db, USER_NODE } from '../core/firebase.js';
import { enableNotifications } from './notifications.js';

const DEFAULT_SETTINGS = {
  notifications_enabled: false,
  vapid_key: '',
  overdue_task_days: 3,
  expense_remind_days: 0,
  quiet_start: 22,
  quiet_end: 6
};

let currentSettings = { ...DEFAULT_SETTINGS };

export function initSettings() {
  db.ref(USER_NODE + 'settings/notifications').on('value', snap => {
    const saved = snap.val() || {};
    currentSettings = { ...DEFAULT_SETTINGS, ...saved };
    if (currentSettings.vapid_key) {
      localStorage.setItem('bcore_vapid_key', currentSettings.vapid_key);
    }
  });

  const actionsBar = document.getElementById('topbar-actions');
  if (!actionsBar || document.getElementById('btn-settings')) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-ghost btn-icon';
  btn.id = 'btn-settings';
  btn.title = 'Ustawienia powiadomień';
  btn.setAttribute('aria-label', 'Ustawienia powiadomień');
  btn.innerHTML = '<i data-lucide="settings"></i>';
  btn.addEventListener('click', openSettingsModal);
  actionsBar.prepend(btn);
  if (window.lucide) window.lucide.createIcons();
}

function buildSettingsMarkup(permStatus, permLabel) {
  return `
    <div class="modal-content">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px; border-bottom:1px solid var(--border-subtle); padding-bottom:10px;">
        <h2 style="font-size:15px; display:flex; align-items:center; gap:8px;">
          <i data-lucide="settings"></i> Ustawienia powiadomień
        </h2>
        <button type="button" class="btn btn-ghost btn-icon" id="settings-close" aria-label="Zamknij"><i data-lucide="x"></i></button>
      </div>

      <div style="margin-bottom:18px;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; padding:9px 10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:var(--radius-sm);">
          <span>Uprawnienia przeglądarki</span>
          <span class="mono" style="font-size:12px;">${permLabel}</span>
        </div>
        <button type="button" class="btn btn-primary" id="btn-enable-notif" style="width:100%; margin-bottom:10px;">
          <i data-lucide="bell"></i> ${permStatus === 'granted' ? 'Powiadomienia aktywne' : 'Włącz powiadomienia'}
        </button>
        <label for="setting-vapid" class="day-label" style="display:block; margin-bottom:4px;">VAPID Key (Firebase Console)</label>
        <input type="text" id="setting-vapid" class="field-input mono" style="width:100%; font-size:12px;" value="${currentSettings.vapid_key || ''}" placeholder="BKagOny09...">
      </div>

      <div style="margin-bottom:18px; display:flex; flex-direction:column; gap:10px;">
        <div style="display:grid; grid-template-columns:1fr 80px; gap:8px; align-items:center;">
          <label for="setting-overdue-days" style="font-size:13px;">Przypomnienie o zadaniach po (dni)</label>
          <input type="number" id="setting-overdue-days" class="field-input mono" style="text-align:center;" value="${currentSettings.overdue_task_days}" min="1" max="30">
        </div>
        <div style="display:grid; grid-template-columns:1fr 80px; gap:8px; align-items:center;">
          <label for="setting-expense-days" style="font-size:13px;">Przypomnienie o wydatku (dni przed)</label>
          <input type="number" id="setting-expense-days" class="field-input mono" style="text-align:center;" value="${currentSettings.expense_remind_days}" min="0" max="7">
        </div>
        <div style="display:grid; grid-template-columns:1fr 72px 20px 72px; gap:6px; align-items:center;">
          <label for="setting-quiet-start" style="font-size:13px;">Cisza nocna</label>
          <input type="number" id="setting-quiet-start" class="field-input mono" style="text-align:center;" value="${currentSettings.quiet_start}" min="0" max="23">
          <span style="text-align:center; color:var(--text-secondary);">-</span>
          <input type="number" id="setting-quiet-end" class="field-input mono" style="text-align:center;" value="${currentSettings.quiet_end}" min="0" max="23">
        </div>
      </div>

      <button type="button" class="btn btn-primary" id="btn-save-settings" style="width:100%; padding:9px;">Zapisz ustawienia</button>
    </div>
  `;
}

function openSettingsModal() {
  document.getElementById('settings-modal-overlay')?.remove();
  const permStatus = ('Notification' in window) ? Notification.permission : 'denied';
  const permLabel = permStatus === 'granted' ? 'Przyznane' : permStatus === 'denied' ? 'Zablokowane' : 'Nie pytano';

  const overlay = document.createElement('div');
  overlay.id = 'settings-modal-overlay';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = buildSettingsMarkup(permStatus, permLabel);
  document.body.appendChild(overlay);
  if (window.lucide) window.lucide.createIcons();

  document.getElementById('settings-close')?.addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

  document.getElementById('btn-enable-notif')?.addEventListener('click', async () => {
    const ok = await enableNotifications();
    const btn = document.getElementById('btn-enable-notif');
    if (ok && btn) btn.textContent = 'Powiadomienia aktywne';
  });

  document.getElementById('btn-save-settings')?.addEventListener('click', async () => {
    const settings = {
      notifications_enabled: ('Notification' in window) && Notification.permission === 'granted',
      vapid_key: document.getElementById('setting-vapid').value.trim(),
      overdue_task_days: parseInt(document.getElementById('setting-overdue-days').value, 10) || 3,
      expense_remind_days: parseInt(document.getElementById('setting-expense-days').value, 10) || 0,
      quiet_start: parseInt(document.getElementById('setting-quiet-start').value, 10) || 22,
      quiet_end: parseInt(document.getElementById('setting-quiet-end').value, 10) || 6
    };
    if (settings.vapid_key) localStorage.setItem('bcore_vapid_key', settings.vapid_key);
    await db.ref(USER_NODE + 'settings/notifications').set(settings);
    overlay.remove();
  });
}

export function getSettings() {
  return currentSettings;
}
