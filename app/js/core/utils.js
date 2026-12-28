// js/utils.js
export const PRESET_MINUTES = [5, 15, 30, 60, 120];

export function getTodayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatDuration(mins) {
  const m = Math.max(1, Math.round(Number(mins) || 15));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h} godz.` : `${h} godz. ${rem} min`;
}

export function resolveDurationMinutes(selectVal, customVal, customUnit) {
  if (selectVal !== 'custom') {
    return Math.max(1, Math.round(Number(selectVal) || 15));
  }
  const num = parseFloat(String(customVal || '').replace(',', '.'));
  if (!Number.isFinite(num) || num <= 0) return 15;
  const factor = customUnit === 'hours' ? 60 : 1;
  return Math.max(1, Math.round(num * factor));
}
