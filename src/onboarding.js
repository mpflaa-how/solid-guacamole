import { requireMember, supabase } from './supabase.js';

const user = await requireMember();
if (user) {
  const form = document.querySelector('#onboarding-form');
  const message = document.querySelector('#message');
  const button = form.querySelector('button');
  const fields = ['name', 'statement', 'focus'];
  function notify(text) {
    message.textContent = text;
    message.hidden = false;
  }

  const { data, error } = await supabase.from('profiles')
    .select('name,statement,focus').eq('id', user.id).maybeSingle();
  if (error) notify('Your profile could not be loaded. Refresh to try again.');
  else {
    for (const field of fields) document.getElementById(field).value = data?.[field] || '';
    form.hidden = false;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const changes = Object.fromEntries(fields.map(key => [key, document.getElementById(key).value.trim()]));
      if (fields.some(key => !changes[key])) {
        notify('Enter your name, bio, and focus area.');
        return;
      }
      button.disabled = true;
      try {
        const { error: saveError } = await supabase.from('profiles')
          .upsert({ id: user.id, ...changes, onboarding_complete: true }, { onConflict: 'id' });
        if (saveError) notify('Unable to save your profile. Please try again.');
        else location.replace('/portal');
      } finally {
        button.disabled = false;
      }
    });
  }
}
