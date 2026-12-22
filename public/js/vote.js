// --- Open ballot: vote via /api/vote, then reveal live result bars. ---
const form = document.getElementById('ballot');

function paint(container, tallies, totalEl) {
  const opts = [...container.querySelectorAll('.opt')];
  let total = 0;
  for (const o of opts) total += tallies[o.dataset.i] || 0;
  container.classList.add('showing-results');
  for (const o of opts) {
    const n = tallies[o.dataset.i] || 0;
    const pct = total ? Math.round((n / total) * 100) : 0;
    o.querySelector('.bar-fill').style.width = pct + '%';
    o.querySelector('.bar-pct').textContent = pct + '% (' + n + ')';
  }
  if (totalEl) totalEl.textContent = total + (total === 1 ? ' vote' : ' votes');
}

async function getResults(month) {
  const r = await fetch('/api/results?month=' + encodeURIComponent(month));
  if (!r.ok) throw new Error('results');
  return (await r.json()).tallies || {};
}

if (form) {
  const month = form.dataset.month;
  const key = 'ebneo_voted_' + month;
  const msg = document.getElementById('voteMsg');
  const totalEl = document.getElementById('voteTotal');
  const btn = form.querySelector('button[type=submit]');
  const lock = () => form.querySelectorAll('input,button').forEach((el) => (el.disabled = true));

  const closed = form.dataset.closes && form.dataset.closes < new Date().toISOString().slice(0, 10);
  const showClosed = () => {
    lock();
    msg.textContent = 'Voting has closed. Here are the results.';
    getResults(month).then((t) => paint(form, t, totalEl)).catch(() => {});
  };

  if (closed) {
    showClosed();
  } else if (localStorage.getItem(key)) {
    lock();
    msg.textContent = 'You have already voted in this poll. Here are the live results.';
    getResults(month).then((t) => paint(form, t, totalEl)).catch(() => {});
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sel = form.querySelector('input[name=opt]:checked');
    if (!sel) { msg.textContent = 'Please choose a study first.'; return; }
    btn.disabled = true;
    try {
      const r = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ month, option: Number(sel.value) }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'vote');
      localStorage.setItem(key, '1');
      lock();
      msg.textContent = data.already
        ? 'You have already voted in this poll. Here are the live results.'
        : 'Thanks for voting! Here are the live results.';
      paint(form, data.tallies || {}, totalEl);
    } catch (err) {
      if (err.message === 'poll_closed') { showClosed(); return; }
      btn.disabled = false;
      msg.textContent = 'Sorry, your vote could not be recorded. Please try again.';
    }
  });
}

// --- Archive: fill bars for any closed poll whose tallies were not frozen in the CMS. ---
for (const el of document.querySelectorAll('.past[data-frozen="0"]')) {
  getResults(el.dataset.month)
    .then((t) => paint(el, t, el.querySelector('.vote-total')))
    .catch(() => {});
}
