import { logout } from '@netlify/identity';
import { api, requireMember } from './api.js';

const user = await requireMember();
if (user) {
  const views = document.querySelectorAll('.view');
  const navigation = document.querySelector('.nav-links');
  const toggle = document.querySelector('.nav-toggle');

  function navigate(id) {
    for (const view of views) view.hidden = view.id !== id;
    document.querySelector('#viewTitle').textContent = id[0].toUpperCase() + id.slice(1);
    for (const link of navigation.querySelectorAll('[data-view]')) {
      link.setAttribute('aria-current', link.dataset.view === id ? 'page' : 'false');
    }
    navigation.classList.remove('nav-links-open');
    toggle.setAttribute('aria-expanded', 'false');
  }

  for (const control of document.querySelectorAll('[data-view]')) {
    control.addEventListener('click', event => {
      event.preventDefault();
      navigate(control.dataset.view);
    });
  }
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(navigation.classList.toggle('nav-links-open')));
  });
  document.querySelector('#logoutBtn').addEventListener('click', async () => {
    try {
      await logout();
      location.replace('/login');
    } catch {
      document.querySelector('#portalStatus').textContent = 'Unable to log out. Please try again.';
    }
  });

  document.querySelector('#userEmail').textContent = user.email;
  document.querySelector('#userRole').textContent = user.admin ? 'Admin' : 'Member';
  document.querySelector('#workspaceLink').hidden = false;
  document.querySelector('#adminLink').hidden = !user.admin;
  document.querySelector('main').hidden = false;
  document.querySelector('#portalStatus').textContent = '';
  navigate('home');

  const list = document.querySelector('#memberList');
  const search = document.querySelector('#memberSearch');
  const { data, error } = await api('members');

  if (error) list.textContent = 'The member directory is temporarily unavailable.';
  else {
    function renderMembers() {
      const query = search.value.trim().toLowerCase();
      const matches = data.filter(member => [member.name, member.focus].some(
        value => value?.toLowerCase().includes(query),
      ));
      list.replaceChildren();
      if (matches.length === 0) list.textContent = 'No matching members.';
      for (const member of matches) {
        const row = document.createElement('div');
        row.className = 'member';
        const name = document.createElement('strong');
        name.textContent = member.name;
        row.append(name, document.createElement('br'), member.focus || '');
        list.append(row);
      }
    }
    search.addEventListener('input', renderMembers);
    renderMembers();
  }
}
