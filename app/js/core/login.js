// app/js/core/login.js
// Obsluga logowania Firebase Auth wydzielona z login.html
import { auth } from './firebase.js';

function setLoginMessage(text, isError) {
  const msg = document.getElementById('login-msg');
  if (!msg) return;
  msg.textContent = text;
  msg.classList.toggle('is-error', Boolean(isError));
}

async function submitLogin(e) {
  e.preventDefault();
  const emailEl = document.getElementById('email');
  const passEl = document.getElementById('password');
  const btn = document.getElementById('login-btn');
  const email = emailEl?.value.trim() || '';
  const pass = passEl?.value.trim() || '';
  if (!email || !pass) return;

  btn.disabled = true;
  setLoginMessage('Logowanie...', false);

  try {
    await auth.signInWithEmailAndPassword(email, pass);
    window.location.replace('index.html');
  } catch (err) {
    setLoginMessage(`Odrzucono: ${err.message || 'Błędne dane logowania.'}`, true);
    btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) window.lucide.createIcons();

  // Przekieruj od razu, jesli uzytkownik ma juz aktywna sesje
  auth.onAuthStateChanged(user => {
    if (user) window.location.replace('index.html');
  });

  const form = document.getElementById('login-form');
  if (form) form.addEventListener('submit', submitLogin);
});
