import { requireMember, supabase } from '../../supabase.js';

const user = await requireMember();
if (user) {
  const categoryList = document.querySelector('#categoryList');
  const threadList = document.querySelector('#threadList');
  const postList = document.querySelector('#postList');
  const status = document.querySelector('#forumStatus');
  const modal = document.querySelector('#threadModal');
  const title = document.querySelector('#threadTitle');
  const body = document.querySelector('#threadBody');
  const reply = document.querySelector('#postInput');
  const start = document.querySelector('#newThreadBtn');
  const send = document.querySelector('#postSend');
  let categoryId;
  let threadId;

  function renderButtons(container, rows, select) {
    container.replaceChildren();
    for (const row of rows) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-secondary';
      button.textContent = row.name ?? row.title;
      button.addEventListener('click', () => select(row.id));
      container.append(button);
    }
  }

  async function selectCategory(id) {
    categoryId = id;
    threadId = undefined;
    start.disabled = false;
    send.disabled = true;
    threadList.textContent = 'Loading threads…';
    postList.textContent = 'Select a thread to view posts.';
    const { data, error } = await supabase.from('threads').select('id,title')
      .eq('category', id).order('created_at', { ascending: false }).limit(100);
    if (categoryId !== id) return;
    if (error) threadList.textContent = 'Threads could not be loaded.';
    else if (data.length === 0) threadList.textContent = 'No threads yet.';
    else renderButtons(threadList, data, selectThread);
  }

  async function selectThread(id) {
    threadId = id;
    send.disabled = false;
    postList.textContent = 'Loading posts…';
    const { data, error } = await supabase.from('posts').select('body,created_at')
      .eq('thread', id).order('created_at').limit(100);
    if (threadId !== id) return;
    if (error) postList.textContent = 'Posts could not be loaded.';
    else if (data.length === 0) postList.textContent = 'No replies yet.';
    else {
      postList.replaceChildren();
      for (const post of data) {
        const article = document.createElement('p');
        article.className = 'forum-post';
        article.textContent = post.body;
        postList.append(article);
      }
    }
  }

  start.addEventListener('click', () => {
    document.querySelector('#threadStatus').textContent = '';
    modal.showModal();
  });
  document.querySelector('#threadCancel').addEventListener('click', () => modal.close());

  document.querySelector('#threadForm').addEventListener('submit', async event => {
    event.preventDefault();
    const heading = title.value.trim();
    const opening = body.value.trim();
    if (!heading || !opening || !categoryId) return;

    const button = document.querySelector('#threadCreate');
    const dialogStatus = document.querySelector('#threadStatus');
    const category = categoryId;
    button.disabled = true;
    try {
      const { data, error } = await supabase.from('threads')
        .insert({ category, title: heading, preview: opening.slice(0, 80), author: user.id })
        .select('id').single();
      if (error) {
        dialogStatus.textContent = 'The thread could not be created. Your draft is still here.';
        return;
      }

      const { error: postError } = await supabase.from('posts')
        .insert({ thread: data.id, author: user.id, body: opening });
      modal.close();
      title.value = '';
      body.value = '';
      await selectCategory(category);
      await selectThread(data.id);
      if (postError) reply.value = opening;
      status.textContent = postError
        ? 'Thread created. The opening post could not be saved and is ready to retry as a reply.'
        : 'Thread created.';
    } finally {
      button.disabled = false;
    }
  });

  send.addEventListener('click', async () => {
    const id = threadId;
    const text = reply.value.trim();
    if (!id || !text) return;
    send.disabled = true;
    try {
      const { error } = await supabase.from('posts').insert({ thread: id, author: user.id, body: text });
      if (error) status.textContent = 'Your reply could not be sent. Please try again.';
      else {
        if (reply.value.trim() === text) reply.value = '';
        status.textContent = 'Reply posted.';
        if (threadId === id) await selectThread(id);
      }
    } finally {
      send.disabled = !threadId;
    }
  });

  document.querySelector('main').hidden = false;
  status.textContent = '';
  const { data, error } = await supabase.from('categories').select('id,name').order('name').limit(100);
  if (error) categoryList.textContent = 'Categories could not be loaded.';
  else if (data.length === 0) categoryList.textContent = 'No categories are available.';
  else renderButtons(categoryList, data, selectCategory);
}
