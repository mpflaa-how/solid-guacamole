import {
  acceptInvite, handleAuthCallback, login as signIn, requestPasswordRecovery, updateUser,
} from '@netlify/identity';

const login = document.querySelector('#login-form');
const recovery = document.querySelector('#recovery-form');
const reset = document.querySelector('#reset-form');
const message = document.querySelector('#auth-message');
const resetHeading = document.querySelector('#reset-heading');
let callback;

function show(form) {
  for (const candidate of [login, recovery, reset]) candidate.hidden = candidate !== form;
  message.hidden = true;
}

function notify(text, type = 'error') {
  message.textContent = text;
  message.className = 'message ' + type;
  message.hidden = false;
}

function onSubmit(form, run, failure) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    message.hidden = true;
    try {
      await run();
    } catch {
      notify(failure);
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit(login, async () => {
  await signIn(document.querySelector('#login-email').value.trim(), document.querySelector('#login-password').value);
  location.replace('/portal');
}, 'Unable to sign in. Check your credentials or request a password reset.');

onSubmit(recovery, async () => {
  await requestPasswordRecovery(document.querySelector('#recovery-email').value.trim());
  notify('If that address has an account, a reset link will arrive by email.', 'success');
}, 'Unable to request a reset right now. Please try again.');

onSubmit(reset, async () => {
  const password = document.querySelector('#new-password').value;
  if (callback?.type === 'invite') await acceptInvite(callback.token, password);
  else if (callback?.type === 'recovery' && callback.user) await updateUser({ password });
  else throw new Error('Invalid callback');
  location.replace('/portal');
}, 'Unable to save that password. Check the link or try a stronger password.');

for (const [id, form] of [['show-recovery', recovery], ['show-login', login]]) {
  document.getElementById(id).addEventListener('click', event => {
    event.preventDefault();
    show(form);
    form.querySelector('input').focus();
  });
}

try {
  callback = await handleAuthCallback();
  if (callback?.type === 'invite' || callback?.type === 'recovery') {
    show(reset);
    resetHeading.textContent = callback.type === 'invite' ? 'Accept your invitation' : 'Reset your password';
    reset.querySelector('input').focus();
  } else if (callback?.user) location.replace('/portal');
  else if (new URLSearchParams(location.search).get('mode') === 'recovery') show(recovery);
} catch {
  notify('This sign-in link could not be used. Request a new link or contact the GFII team.');
}
