// app/js/budget/wishlist.js
// Skrzynka marzen (wydatki na kiedys) - niezalezny modul pod budget.html
import { db, USER_NODE } from '../core/firebase.js';
import { escapeHTML } from '../core/utils.js';

function renderWishlistItems(listEl, data) {
  listEl.innerHTML = '';
  if (!data || Object.keys(data).length === 0) {
    listEl.innerHTML = '<div class="state-box">Brak zaplanowanych pozycji w skrzynce marzeń.</div>';
    return;
  }

  Object.keys(data).reverse().forEach(key => {
    const item = data[key];
    const row = document.createElement('div');
    row.className = 'wishlist-item';

    const priceHtml = item.price
      ? ` <span class="mono" style="color:var(--text-secondary);">(${escapeHTML(item.price)} PLN)</span>`
      : '';
    row.innerHTML = `
      <span><strong>${escapeHTML(item.name)}</strong>${priceHtml}</span>
      <button type="button" class="btn btn-ghost btn-icon" data-del-wish="${key}" aria-label="Oznacz jako zrealizowane" title="Usuń / zrealizowane">
        <i data-lucide="check"></i>
      </button>
    `;
    listEl.appendChild(row);
  });

  if (window.lucide) window.lucide.createIcons();
}

export function initWishlistEngine() {
  const form = document.getElementById('wishlist-form');
  const inputName = document.getElementById('wishlist-input');
  const inputPrice = document.getElementById('wishlist-price');
  const btn = document.getElementById('btn-save-wishlist');
  const listEl = document.getElementById('wishlist-list');
  if (!listEl) return;

  const ref = db.ref(USER_NODE + 'wishlist');

  if (form && inputName && btn) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = inputName.value.trim();
      const price = inputPrice ? inputPrice.value.trim() : '';
      if (!name) return;

      btn.disabled = true;
      btn.textContent = 'Zapis...';
      try {
        await ref.push({ name, price, date: new Date().toISOString() });
        inputName.value = '';
        if (inputPrice) inputPrice.value = '';
      } catch (err) {
        listEl.innerHTML = `<div class="state-box is-error">Błąd zapisu: ${escapeHTML(err.message)}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Dodaj';
      }
    });
  }

  listEl.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-del-wish]');
    if (!delBtn) return;
    const key = delBtn.getAttribute('data-del-wish');
    try {
      await ref.child(key).remove();
    } catch (err) {
      listEl.innerHTML = `<div class="state-box is-error">Błąd usuwania: ${escapeHTML(err.message)}</div>`;
    }
  });

  ref.on(
    'value',
    snap => renderWishlistItems(listEl, snap.val()),
    err => {
      listEl.innerHTML = `<div class="state-box is-error">Błąd odczytu listy: ${escapeHTML(err.message)}</div>`;
    }
  );
}
