import { logout } from '@netlify/identity';

const button = document.getElementById('exit-session');
button.disabled = false;
button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    await logout();
    location.replace('/login');
  } catch {
    button.disabled = false;
    document.getElementById('approval-status').textContent = 'Unable to sign out. Please try again.';
  }
});
