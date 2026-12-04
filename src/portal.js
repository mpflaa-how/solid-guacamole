import { logout } from '@netlify/identity';
import { api, requireMember } from './api.js';
import { initializeFocus } from './workspace-focus.js';

const user = await requireMember();
if (user) {
  const views = new Map([...document.querySelectorAll('.view')].map(view => [view.id, view]));
  const navigation = [...document.querySelectorAll('[data-view]')];
  const status = document.querySelector('#portalStatus');
  const list = document.querySelector('#memberList');
  const search = document.querySelector('#memberSearch');
  const dialog = document.querySelector('#page-search');
  const launcher = document.querySelector('#open-search');
  const query = document.querySelector('#page-query');
  const results = document.querySelector('#page-results');
  const empty = document.querySelector('#page-search-empty');
  let directoryRequest;

  async function loadDirectory() {
    const { data, error } = await api('members');
    if (error) {
      list.textContent = 'The member directory is temporarily unavailable. Reopen Members to retry.';
      directoryRequest = null;
      return;
    }
    function render() {
      const term = search.value.trim().toLowerCase();
      const matches = data.filter(member => [member.name, member.focus].some(
        value => value?.toLowerCase().includes(term),
      ));
      list.replaceChildren();
      if (matches.length === 0) list.textContent = term ? 'No matching members.' : 'No other member profiles yet.';
      for (const member of matches) {
        const row = document.createElement('div');
        row.className = 'member-row';
        const name = document.createElement('strong');
        const focus = document.createElement('span');
        name.textContent = member.name;
        focus.textContent = member.focus || '';
        row.append(name, focus);
        list.append(row);
      }
    }
    search.addEventListener('input', render);
    render();
  }

  function showView({ focus = false, initial = false } = {}) {
    const hash = location.hash.slice(1);
    if (hash === 'workspace-main' && !initial) return;
    const id = views.has(hash) ? hash : 'home';
    for (const [key, view] of views) view.hidden = key !== id;
    for (const link of navigation) {
      if (link.dataset.view === id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const heading = views.get(id).querySelector('h1');
    document.title = id === 'home' ? 'Workspace | GFII' : heading.textContent + ' | GFII';
    if (focus) {
      window.scrollTo(0, 0);
      heading.focus({ preventScroll: true });
    }
    if (id === 'members' && !directoryRequest) directoryRequest = loadDirectory();
  }
  window.addEventListener('hashchange', () => showView({ focus: true }));

  const pages = [
    ...navigation.map(link => [link.lastChild.textContent.trim(), link.getAttribute('href')]),
    ['Journal', '/src/apps/journal/index.html'],
    ['Finance OS', '/src/apps/finance-os/index.html'],
    ['Community Forum', '/src/apps/forum/index.html'],
    ['Edit profile', '/onboarding.html'],
    ['Reset password', '/login?mode=recovery'],
  ];
  if (user.admin) pages.push(['Review applications', '/admin.html']);

  function renderSearch() {
    const term = query.value.trim().toLowerCase();
    const matches = pages.filter(([label]) => label.toLowerCase().includes(term));
    empty.hidden = matches.length > 0;
    results.replaceChildren();
    for (const [label, href] of matches) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      link.addEventListener('click', () => dialog.close());
      item.append(link);
      results.append(item);
    }
  }

  function openSearch() {
    if (dialog.open) return;
    query.value = '';
    renderSearch();
    dialog.showModal();
    query.focus();
  }

  launcher.addEventListener('click', openSearch);
  query.addEventListener('input', renderSearch);
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter') results.querySelector('a')?.click();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      results.querySelector('a')?.focus();
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
  });
  dialog.addEventListener('close', () => launcher.focus());

  document.querySelector('#logoutBtn').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await logout();
      location.replace('/login');
    } catch {
      document.querySelector('#account-status').textContent = 'Unable to sign out. Please try again.';
      button.disabled = false;
    }
  });

  document.querySelector('#userEmail').textContent = user.email;
  document.querySelector('#userRole').textContent = user.admin ? 'Administrator' : 'Member';
  document.querySelector('#adminLink').hidden = !user.admin;
  document.querySelector('#mobile-admin').hidden = !user.admin;
  document.querySelector('#workspace-date').textContent = new Intl.DateTimeFormat(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  }).format();
  initializeFocus(user.id);
  document.querySelector('#workspace-shell').hidden = false;
  status.hidden = true;
  showView({ initial: true });

  const { data: profile } = await api('profile');
  const firstName = profile?.name?.trim().split(/\s+/)[0];
  if (firstName) document.querySelector('#greeting').textContent = 'Welcome back, ' + firstName + '.';
}
