// app/js/core/global.js
// Wspolny topbar: realny status polaczenia RTDB, nawigacja, wylogowanie i powiadomienia
import { db, auth } from './firebase.js';
import { initNotifications, initForegroundMessaging } from '../notifications/notifications.js';
import { initSettings } from '../notifications/settings.js';

function markActiveNav() {
  const isBudget = window.location.pathname.includes('budget.html');
  document.querySelectorAll('.nav-tab').forEach(link => {
    const key = link.getAttribute('data-nav');
    const active = (isBudget && key === 'budget') || (!isBudget && key === 'index');
    link.classList.toggle('is-active', active);
  });
}

function initConnectionStatus() {
  const pill = document.getElementById('sync-pill');
  const label = document.getElementById('cloud-status');
  if (!db || !pill || !label) return;

  db.ref('.info/connected').on('value', snap => {
    const online = snap.val() === true;
    pill.classList.toggle('is-offline', !online);
    label.textContent = online ? 'Online' : 'Offline';
  });
}

function initLogout() {
  const btn = document.getElementById('btn-logout');
  if (!btn || !auth) return;

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await auth.signOut();
      window.location.replace('login.html');
    } catch (err) {
      console.error('[Auth] Logout failed:', err);
      btn.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  markActiveNav();
  initConnectionStatus();
  initLogout();
  initSettings();
  initNotifications();
  initForegroundMessaging();
  if (window.lucide) window.lucide.createIcons();
});
