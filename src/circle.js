import { logout } from '@netlify/identity';
import { api, requireMember } from './api.js';

const get = id => document.getElementById(id);
const user = await requireMember();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function handleForm(form, submit) {
  const button = form.querySelector('button');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } finally {
      button.disabled = false;
    }
  });
}

async function loadSession() {
  const { data, error } = await api('circle-session');
  const link = get('join');
  link.hidden = !data;
  if (data) link.href = data.meeting_url;
  get('session-status').textContent = error || (data
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' }).format(new Date(data.starts_at))
    : 'The host hasn’t set the next session yet.');
}

function requestCard(request) {
  const card = element('details');
  const summary = element('summary', request.project);
  const state = request.answered ? 'Host replied' : 'Waiting for a host reply';
  summary.append(element('small', state));
  const original = element('p', request.question, 'thread-text');
  const replies = element('div');
  const status = element('p');
  status.setAttribute('role', 'status');
  const form = element('form');
  const label = element('label', user.admin ? 'Reply as host' : 'Share how it went');
  const field = element('textarea');
  field.id = 'reply-' + request.id;
  field.name = 'body';
  field.rows = 3;
  field.required = true;
  field.maxLength = 2000;
  label.htmlFor = field.id;
  form.append(label, field, element('button', user.admin ? 'Send reply' : 'Send follow-up', 'button'), status);
  card.append(summary, original, replies, form);

  async function loadReplies() {
    const { data, error } = await api('circle-replies?requestId=' + request.id);
    replies.replaceChildren();
    if (error) {
      replies.textContent = error;
      return;
    }
    if (!data.length) replies.append(element('p', 'No replies yet.'));
    for (const item of data) {
      const message = element('div', '', 'thread-reply');
      message.append(element('strong', item.is_host ? 'Circle host' : request.mine ? 'You' : 'Member'));
      message.append(element('p', item.body, 'thread-text'));
      replies.append(message);
    }
  }

  card.addEventListener('toggle', () => {
    if (card.open) loadReplies();
  });
  handleForm(form, async fields => {
    const { error } = await api('circle-replies', { requestId: request.id, body: fields.body });
    status.textContent = error || 'Sent.';
    if (!error) {
      form.reset();
      if (user.admin) summary.querySelector('small').textContent = 'Host replied';
      await loadReplies();
    }
  });
  return card;
}

async function loadRequests() {
  const list = get('request-list');
  const { data, error } = await api('circle-requests');
  list.replaceChildren();
  if (error || !data.length) {
    list.textContent = error || (user.admin ? 'No Circle requests yet.' : 'Your requests will appear here after you send one.');
    return;
  }
  list.append(...data.map(requestCard));
}

if (user) {
  get('access-status').textContent = '';
  get('circle').hidden = false;
  get('sign-out').hidden = false;
  get('sign-out').addEventListener('click', async () => {
    try {
      await logout();
      location.replace('/login');
    } catch {
      get('access-status').textContent = 'Unable to sign out. Please try again.';
    }
  });
  if (user.admin) {
    get('applications-link').hidden = false;
    get('request-heading').textContent = 'Circle requests and follow-ups';
    const form = get('session-form');
    form.hidden = false;
    handleForm(form, async fields => {
      const starts = new Date(fields['starts-at']);
      if (!Number.isFinite(starts.getTime())) {
        get('session-save-status').textContent = 'Enter a valid start time.';
        return;
      }
      const { error } = await api('circle-session', {
        startsAt: starts.toISOString(),
        meetingUrl: fields['meeting-url'],
      });
      get('session-save-status').textContent = error || 'Session saved.';
      if (!error) await loadSession();
    });
  }
  handleForm(get('request-form'), async fields => {
    const { error } = await api('circle-requests', fields);
    get('request-status').textContent = error || 'Sent to the Circle host. Check your requests for a reply.';
    if (!error) {
      get('request-form').reset();
      await loadRequests();
    }
  });
  await Promise.all([loadRequests(), loadSession()]);
}
