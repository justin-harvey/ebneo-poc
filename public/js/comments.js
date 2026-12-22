// Comments under a review. The section stays hidden unless /api/comments answers, so a
// database problem never shows readers a form that cannot work.
const section = document.getElementById('comments');
const list = document.getElementById('commentList');
const none = document.getElementById('commentNone');
const form = document.getElementById('commentForm');
const msg = document.getElementById('commentMsg');
const slug = section.dataset.slug;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.textContent = text; // always text, never HTML
  return n;
};

function show(comments) {
  list.replaceChildren(...comments.map((c) => {
    const li = el('li', 'comment', '');
    const head = el('p', 'comment-head', '');
    const date = new Date(c.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    head.append(el('strong', '', c.name), el('span', '', [c.affiliation, date].filter(Boolean).join(' · ')));
    li.append(head, el('p', 'comment-body', c.body));
    return li;
  }));
  none.hidden = comments.length > 0;
  section.hidden = false;
}

const PROBLEMS = {
  bad_name: 'Please enter your name (2 to 80 characters).',
  bad_affiliation: 'Please shorten your affiliation to 120 characters.',
  bad_email: 'Please check your email address, or leave it blank.',
  bad_comment: 'Please write a comment of up to 3,000 characters.',
  limited: 'You have sent several comments recently. Please try again in an hour.',
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  msg.textContent = 'Sending…';
  try {
    const r = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug, ...Object.fromEntries(new FormData(form)) }),
    });
    const d = await r.json();
    if (r.ok) {
      form.reset();
      msg.textContent = 'Thank you. An editor will read your comment before it appears here.';
    } else {
      msg.textContent = PROBLEMS[d.error] || 'Your comment could not be sent. Please try again later.';
    }
  } catch {
    msg.textContent = 'Your comment could not be sent. Please try again later.';
  }
  button.disabled = false;
});

fetch('/api/comments?slug=' + encodeURIComponent(slug))
  .then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((d) => show(d.comments))
  .catch(() => {});
