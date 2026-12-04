import { requireMember } from '../../supabase.js';

const user = await requireMember();
if (user) {
  const entry = document.querySelector('#journal-entry');
  const status = document.querySelector('#journal-status');
  const key = 'gfii-journal:' + user.id;
  try {
    entry.value = localStorage.getItem(key) || '';
    entry.addEventListener('input', () => {
      try {
        localStorage.setItem(key, entry.value);
        status.textContent = 'Saved on this browser.';
      } catch {
        status.textContent = 'Could not save. Copy your entry before leaving.';
      }
    });
    document.querySelector('main').hidden = false;
    status.textContent = 'Entries are saved in this browser.';
  } catch {
    status.textContent = 'Browser storage is unavailable.';
  }
}
