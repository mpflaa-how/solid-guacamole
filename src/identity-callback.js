const parameters = new URLSearchParams(location.hash.slice(1));
if (['invite_token', 'recovery_token', 'confirmation_token', 'email_change_token'].some(key => parameters.has(key))) {
  location.replace('/login' + location.hash);
}
