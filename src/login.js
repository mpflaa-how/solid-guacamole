import { supabase } from './supabase.js';

const login = document.querySelector('#login-form');
const recovery = document.querySelector('#recovery-form');
const reset = document.querySelector('#reset-form');
const message = document.querySelector('#auth-message');
const callback = new URLSearchParams(location.hash.slice(1));
const query = new URLSearchParams(location.search);
const acceptingInvite = callback.get('type') === 'invite' && callback.has('access_token');
const recovering = callback.get('type') === 'recovery' || acceptingInvite;
const callbackError = callback.has('error') || query.has('error');
let canSetPassword = false;

function show(form) {
  for (const candidate of [login, recovery, reset]) candidate.hidden = candidate !== form;
  message.hidden = true;
}

function notify(text, type = 'error') {
  message.textContent = text;
  message.className = 'message ' + type;
  message.hidden = false;
}

function onSubmit(form, run) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    message.hidden = true;
    try {
      await run();
    } catch {
      notify('Something went wrong. Please try again.');
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit(login, async () => {
  const email = document.querySelector('#login-email').value.trim();
  const password = document.querySelector('#login-password').value;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) notify('Unable to sign in. Check your credentials or request a password reset.');
  else location.replace('/portal');
});

onSubmit(recovery, async () => {
  const email = document.querySelector('#recovery-email').value.trim();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + '/login.html',
  });
  if (error) notify('Unable to request a reset right now. Please try again.');
  else notify('If that address has an account, a reset link will arrive by email.', 'success');
});

onSubmit(reset, async () => {
  if (!canSetPassword) return;
  const password = document.querySelector('#new-password').value;
  const { error } = await supabase.auth.updateUser({ password });
  if (error) notify('Unable to save that password. Try a stronger password or request a new link.');
  else location.replace('/portal');
});

for (const [id, form] of [['show-recovery', recovery], ['show-login', login]]) {
  document.getElementById(id).addEventListener('click', event => {
    event.preventDefault();
    show(form);
    form.querySelector('input').focus();
  });
}

supabase.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY' || (acceptingInvite && event === 'SIGNED_IN')) {
    canSetPassword = true;
    show(reset);
    reset.querySelector('input').focus();
  }
});

async function initialize() {
  if (callbackError) {
    show(recovery);
    notify('This sign-in link could not be used. Request a new password reset link.');
    return;
  }
  if (recovering && !canSetPassword) {
    show(recovery);
    notify('Open the password reset link from your email to set a new password.');
    return;
  }
  if (query.get('mode') === 'recovery') {
    show(recovery);
    return;
  }
  if (canSetPassword) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (session && !canSetPassword) location.replace('/portal');
}

initialize().catch(() => notify('Sign-in is temporarily unavailable.'));
