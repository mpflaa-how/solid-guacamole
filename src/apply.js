import { supabase } from './supabase.js';

    const applyForm = document.querySelector('.apply-form');
    const msgDiv = document.getElementById('apply-msg');

    function showMessage(text, type='info') {
      msgDiv.textContent = text;
      msgDiv.className = 'message ' + type;
      msgDiv.hidden = false;
    }

    applyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = applyForm.querySelector('button');
      btn.disabled = true;
      btn.textContent = 'Submitting…';
      msgDiv.hidden = true;

      const formData = new FormData(applyForm);
      const data = {
        name: formData.get('name').trim(),
        email: formData.get('email').trim().toLowerCase(),
        working_on: formData.get('intent').trim(),
        why_join: formData.get('intent').trim(),
        who_they_want: '', // optional field
        status: 'pending'
      };

      try {
        if (!data.name || !data.why_join) {
          showMessage('Enter your name and tell us why you want to join.', 'error');
          return;
        }
        const { error } = await supabase.from('applications').insert([data]);
        if (error) throw error;

        showMessage('Application submitted! You will be notified when approved.', 'success');
        applyForm.reset();
      } catch (err) {
        showMessage('Unable to submit your application right now. Please try again.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Submit Application';
      }
    });

applyForm.querySelector('button').disabled = false;
