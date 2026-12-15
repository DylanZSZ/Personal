/* Comment form for agent failures, shown in a pop-up. There is no server: "Post comment on GitHub" opens a
   new issue in the collection repository with the comment filled in, and the visitor
   reviews and submits it there. */
(() => {
  const REPO = 'DylanZSZ/agent-failure-repo';
  const PAGE = 'https://dylanzsz.github.io/failure-atlas/';
  const DRAFT_KEY = 'failure-atlas-comment-draft';

  const form = document.getElementById('failure-form');
  if (!form) return;
  const what = form.elements.what, agent = form.elements.agent;
  const error = document.getElementById('rf-what-error'), statusBox = document.getElementById('rf-status');
  const issuesLink = `<a href="https://github.com/${REPO}/issues/new" target="_blank" rel="noopener">a new issue on GitHub</a>`;

  function say(message, isError) {
    statusBox.classList.toggle('is-error', Boolean(isError));
    statusBox.innerHTML = message;   // fixed strings only; nothing the visitor typed
  }

  function read() {
    const d = {
      what: what.value.trim(),
      kinds: [...form.querySelectorAll('input[name="kind"]:checked')].map(i => i.value),
      agent: agent.value.trim()
    };
    const bad = d.what.length < 10;
    what.setAttribute('aria-invalid', bad ? 'true' : 'false');
    error.classList.toggle('is-shown', bad);
    if (bad) { what.focus(); say('Please describe what happened first.', true); return null; }
    say('');
    return d;
  }

  function body(d, markdown) {
    const head = t => (markdown ? '### ' + t : t.toUpperCase());
    const out = [head('What happened'), d.what, ''];
    if (d.kinds.length) out.push(head('Kind of failure'), ...d.kinds.map(k => '- ' + k), '');
    if (d.agent) out.push(head('Agent and model'), d.agent, '');
    out.push(markdown ? `_Posted from the [Failure Atlas](${PAGE}) comment form._` : 'From the Failure Atlas comment form: ' + PAGE);
    return out.join('\n');
  }
  const title = d => { const c = [...d.what.replace(/\s+/g, ' ')]; return 'Failure report: ' + c.slice(0, 70).join('').trim() + (c.length > 70 ? '…' : ''); };

  async function copy(value) {
    try { await navigator.clipboard.writeText(value); return true; } catch (e) { /* fall through */ }
    try {
      const t = document.createElement('textarea');
      t.value = value; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:-9999px';
      const prev = document.activeElement;
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove();
      if (prev && prev.focus) prev.focus();
      return ok;
    } catch (e) { return false; }
  }
  const settle = p => Promise.race([p, new Promise(r => setTimeout(() => r(false), 1500))]);

  // A long comment does not fit in a link. The copy starts and the tab opens inside the
  // same click so neither is blocked; the message is filled in once the copy settles.
  const STUB = '_Replace this line with your comment: it was copied when you pressed the button, so paste it here. If pasting gives nothing, go back to the form and press the Copy button._';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const d = read(); if (!d) return;
    const text = body(d, true);
    const base = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title(d))}&body=`;
    const link = base + encodeURIComponent(text);
    // A signed-out visitor is sent to github.com/login?return_to=<link encoded again>, and GitHub
    // answers with an error page once that request passes about 6.5 KB. Measure the encoded-again
    // length the way GitHub builds it (it also escapes ! ' ( ) *) and leave room for browser headers.
    const long = encodeURIComponent(link).replace(/[!'()*]/g, '%21').length > 4000;
    const copying = long ? copy(text) : null;
    window.open(long ? base + encodeURIComponent(STUB) : link, '_blank', 'noopener');
    const pasted = long && await settle(copying);
    const fallback = `Nothing opened? Press the Copy button and paste it into ${issuesLink}.`;
    if (!long) say('GitHub opened in a new tab with your comment filled in. Read it over there, then press “Create”. ' + fallback);
    else if (pasted) say('Your comment is long, so it was copied for you. Paste it into the new issue that opened on GitHub, then press “Create”. ' + fallback);
    else say(`Your comment is too long for a link, and copying it was blocked. Press the Copy button, then paste it into ${issuesLink}.`);
  });

  // The tags look like buttons, so Enter should tick one rather than submit the form.
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'kind') { e.preventDefault(); e.target.click(); } });

  document.getElementById('rf-copy').addEventListener('click', async () => {
    const d = read(); if (!d) return;
    const ok = await settle(copy(body(d, false)));
    say(ok ? `Copied. You can paste it into ${issuesLink}.` : 'Your browser blocked copying. Select the text in the box and copy it by hand.', !ok);
  });

  form.addEventListener('input', event => {
    if (event.target === what && what.getAttribute('aria-invalid') === 'true' && what.value.trim().length >= 10) {
      what.setAttribute('aria-invalid', 'false'); error.classList.remove('is-shown'); say('');
    }
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ what: what.value, agent: agent.value, kinds: [...form.querySelectorAll('input[name="kind"]:checked')].map(i => i.value) })); } catch (e) { /* storage unavailable */ }
  });
  try {   // keep a draft for this tab so a reload does not lose the text
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (saved) {
      if (!what.value) what.value = saved.what || '';
      if (!agent.value) agent.value = saved.agent || '';
      form.querySelectorAll('input[name="kind"]').forEach(i => { if ((saved.kinds || []).includes(i.value)) i.checked = true; });
    }
  } catch (e) { /* storage unavailable */ }

  /* ---------- the floating button and the pop-up ---------- */
  const dialog = document.getElementById('contribute'), fab = document.getElementById('share-fab');
  if (dialog && fab && typeof dialog.showModal === 'function') {
    const open = () => { if (!dialog.open) { dialog.showModal(); document.documentElement.classList.add('share-open'); } };
    fab.hidden = false;
    // Park the button while another share link is on screen, so two prompts never compete.
    const prompts = document.querySelectorAll('.hero-share, .atl-closing-share a'), onScreen = new Set();
    if (prompts.length && 'IntersectionObserver' in window) {
      prompts.forEach(p => { const r = p.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) onScreen.add(p); });
      fab.classList.toggle('is-parked', onScreen.size > 0);
      const watch = new IntersectionObserver(es => {
        es.forEach(e => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
        fab.classList.toggle('is-parked', onScreen.size > 0);
      });
      prompts.forEach(p => watch.observe(p));
    }
    // A saved draft changes the label, so a returning visitor can find it again.
    const markDraft = () => {
      const has = what.value.trim().length > 0;
      fab.classList.toggle('has-draft', has);
      fab.querySelector('.share-fab-text').textContent = has ? 'Continue your comment' : 'Share a failure';
    };
    markDraft(); form.addEventListener('input', markDraft);
    fab.addEventListener('click', open);
    document.querySelectorAll('[data-open-share]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(); }));
    document.getElementById('share-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });   // a click on the backdrop
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('share-open');
      if (location.hash === '#contribute') history.replaceState(null, '', location.pathname + location.search);
    });
    if (location.hash === '#contribute') open();
    window.addEventListener('hashchange', () => { if (location.hash === '#contribute') open(); });
  }
})();
