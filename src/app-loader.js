import { requireMember } from './supabase.js';

const grid = document.querySelector('#appGrid');
const apps = ['journal', 'finance-os', 'forum'];

if (await requireMember()) {
  const results = await Promise.allSettled(apps.map(async slug => {
    const path = '/src/apps/' + slug + '/';
    const response = await fetch(path + 'manifest.json');
    if (!response.ok) throw new Error('Workspace tool metadata unavailable.');
    return { ...await response.json(), path };
  }));

  grid.replaceChildren();
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    const app = result.value;
    const card = document.createElement('article');
    card.className = 'card';
    const title = document.createElement('h3');
    title.textContent = app.name;
    const description = document.createElement('p');
    description.textContent = app.description;
    const link = document.createElement('a');
    link.className = 'btn-ghost';
    link.href = app.path + 'index.html';
    link.textContent = 'Open ' + app.name;
    card.append(title, description, link);
    grid.append(card);
  }
  if (results.some(result => result.status === 'rejected')) {
    const status = document.createElement('p');
    status.textContent = 'Some workspace tools could not be loaded. Refresh to try again.';
    grid.append(status);
  }
}
