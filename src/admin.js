import { api } from './api.js';

const status = document.querySelector('#review-status');
const queue = document.querySelector('#review-queue');

const { data, error, status: code } = await api('applications');
if (code === 401) location.replace('/login');
else if (error) status.textContent = error;
else {
  status.textContent = data.length ? '' : 'No pending applications.';
  for (const application of data) {
    const card = document.createElement('article');
    card.className = 'card';
    const title = document.createElement('h2');
    const email = document.createElement('p');
    const intent = document.createElement('p');
    title.textContent = application.name;
    email.textContent = application.email;
    intent.textContent = application.intent;
    const buttons = ['approved', 'rejected'].map(decision => {
      const button = document.createElement('button');
      button.className = decision === 'approved' ? 'btn-primary' : 'btn-secondary';
      button.textContent = decision === 'approved' ? 'Approve' : 'Reject';
      button.addEventListener('click', async () => {
        for (const control of buttons) control.disabled = true;
        const result = await api('applications', { id: application.id, decision });
        if (result.error) {
          status.textContent = result.error;
          for (const control of buttons) control.disabled = false;
          return;
        }
        if (decision === 'approved') {
          const instruction = document.createElement('p');
          const link = document.createElement('a');
          link.href = 'https://app.netlify.com/projects/gfii/identity';
          link.textContent = 'Open Netlify Identity';
          instruction.append('Approved. Send the invitation to ' + application.email + ' from ', link, '.');
          card.replaceChildren(title, instruction);
          status.textContent = 'Approval saved.';
        } else {
          card.remove();
          status.textContent = 'Application rejected.';
        }
      });
      return button;
    });
    card.append(title, email, intent, ...buttons);
    queue.append(card);
  }
}
