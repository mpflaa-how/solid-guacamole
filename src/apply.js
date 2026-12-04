import { api } from './api.js';

const form = document.querySelector('.apply-form');
const message = document.querySelector('#apply-msg');
const button = form.querySelector('button');

button.disabled = false;
form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  message.hidden = true;
  try {
    const { error } = await api('apply', Object.fromEntries(new FormData(form)));
    message.className = 'message ' + (error ? 'error' : 'success');
    message.textContent = error || 'Application received. If approved, you’ll receive an invitation by email.';
    message.hidden = false;
    if (!error) form.reset();
  } finally {
    button.disabled = false;
  }
});
