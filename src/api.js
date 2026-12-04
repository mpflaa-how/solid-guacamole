export async function api(resource, body) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
  let response;
  try {
    response = await fetch('/api/' + resource, options);
  } catch {
    return { error: 'Connection unavailable. Please try again.' };
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    return { error: result?.error || 'The service is temporarily unavailable.', status: response.status };
  }
  return { data: result };
}

export async function requireMember() {
  const { data, status, error } = await api('me');
  if (status === 401) location.replace('/login');
  else if (status === 403) location.replace('/not-approved.html');
  else if (error) {
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = error;
    document.body.prepend(message);
  }
  return data;
}
