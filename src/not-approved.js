import { supabase } from './supabase.js';

const button = document.getElementById('exit-session');
button.disabled = false;
button.addEventListener('click', async () => {
  button.disabled = true;
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (!error) location.replace('/login');
  else {
    button.disabled = false;
    document.getElementById('approval-status').textContent = 'Unable to sign out. Please try again.';
  }
});
