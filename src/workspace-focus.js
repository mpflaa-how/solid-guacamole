export function initializeFocus(userId) {
  const form = document.querySelector('#focus-form');
  const field = document.querySelector('#focus-input');
  const list = document.querySelector('#focus-list');
  const count = document.querySelector('#focus-count');
  const status = document.querySelector('#focus-status');
  const button = form.querySelector('button');
  const key = 'gfii-focus:v1:' + userId;
  const day = new Date().toLocaleDateString('en-CA');
  const limit = 5;
  let entries = [];
  let storageError = false;

  function load() {
    try {
      const stored = JSON.parse(localStorage.getItem(key) || 'null');
      entries = stored?.day === day && Array.isArray(stored.entries)
        ? stored.entries.filter(entry => typeof entry?.title === 'string').slice(0, limit)
        : [];
      storageError = false;
    } catch {
      storageError = true;
    }
  }

  function save(next) {
    try {
      localStorage.setItem(key, JSON.stringify({ day, entries: next }));
      entries = next;
      storageError = false;
      return true;
    } catch {
      storageError = true;
      return false;
    }
  }

  function render() {
    count.hidden = entries.length === 0;
    count.textContent = entries.filter(entry => entry.done).length + ' / ' + entries.length + ' done';
    status.textContent = storageError ? 'Browser storage is unavailable. Changes could not be saved.'
      : entries.length === 0 ? 'No priorities yet.'
      : entries.length === limit ? 'Five priorities added. Remove one to add another.' : '';
    list.replaceChildren();
    button.disabled = entries.length === limit;
    for (const [index, entry] of entries.entries()) {
      const item = document.createElement('li');
      const label = document.createElement('label');
      const done = document.createElement('input');
      done.type = 'checkbox';
      done.checked = entry.done;
      const title = document.createElement('span');
      title.textContent = entry.title;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'quiet-button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + entry.title);
      done.addEventListener('change', () => {
        save(entries.map((row, position) => position === index ? { ...row, done: done.checked } : row));
        render();
        list.children[index]?.querySelector('input')?.focus();
      });
      remove.addEventListener('click', () => {
        save(entries.filter((_, position) => position !== index));
        render();
        field.focus();
      });
      label.append(done, title);
      item.className = 'focus-item';
      item.append(label, remove);
      list.append(item);
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const title = field.value.trim();
    if (!title || entries.length >= limit) return;
    if (save([...entries, { title, done: false }])) field.value = '';
    render();
    field.focus();
  });
  field.addEventListener('input', () => field.setCustomValidity(''));
  field.addEventListener('change', () => {
    if (field.value && !field.value.trim()) field.setCustomValidity('Enter a priority.');
  });
  window.addEventListener('storage', event => {
    if (event.key === key) {
      load();
      render();
    }
  });
  load();
  render();
}
