const groups = [
  ['10', 'english', 'English Language & Literature', 2, 8],
  ['10', 'english-communication', 'English Communicative', 4, 6],
  ['10', 'hindi', 'Hindi A', 2, 8],
  ['10', 'hindi-b', 'Hindi B', 2, 8],
  ['10', 'mathematics', 'Mathematics (Standard)', 2, 8],
  ['10', 'science', 'Science', 2, 21],
  ['10', 'social-science', 'Social Science', 2, 8],
  ['12', 'business-studies', 'Business Studies', 2, 8],
  ['12', 'english', 'English Core', 2, 8],
];

const samplePath = (grade, key, number) => `samples/class-${grade}-${key}-paper-${number}.pdf`;

module.exports = function startWorksheetLibrary(document) {
  const classFilter = document.querySelector('#worksheet-class');
  if (!classFilter) return;
  const filters = document.querySelector('#worksheet-filters');
  const subjectFilter = document.querySelector('#worksheet-subject');
  const selection = document.querySelector('#worksheet-selection');
  const results = document.querySelector('#worksheet-results');
  const trial = document.querySelector('#worksheet-trial');
  const trialUrl = trial && new URL(trial.href);
  const more = document.querySelector('#worksheet-more');
  const form = document.querySelector('#worksheet-access');
  const unlock = document.querySelector('#worksheet-unlock');
  const status = document.querySelector('#worksheet-status');
  const extended = document.querySelector('#worksheet-extended');
  const verify = document.querySelector('#worksheet-verify');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(document.location.hostname);
  const preview = local && new URLSearchParams(document.location.search).get('preview') === '1';
  const endpoint = preview ? '/__worksheet-demo' : document.querySelector('[name="worksheet-service"]').content;
  const enabled = preview || (!local && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint));
  let access;
  let challenge;
  unlock.hidden = !enabled;
  document.querySelector('#worksheet-demo-note').hidden = !preview;
  if (preview) {
    for (const link of document.querySelectorAll('[data-worksheet-class]')) {
      link.href = `?preview=1&class=${link.dataset.worksheetClass}#worksheets`;
    }
  }
  async function api(body) {
    const response = await fetch(endpoint, {
      method: 'POST', body: JSON.stringify(body), credentials: 'omit',
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw Error('The library is temporarily unavailable.');
    const result = await response.json();
    if (!result.ok) throw Error(result.message);
    return result;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (!enabled || button.disabled) return;
    const fields = new FormData(form);
    const email = String(fields.get('email')).trim().toLowerCase();
    if (!/^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[\w.\-]+)?@gmail\.com$/.test(email)) {
      status.textContent = 'Enter a Gmail address ending in @gmail.com.';
      form.elements.email.focus();
      return;
    }
    button.disabled = true;
    status.textContent = 'Sending your verification code...';
    try {
      const reply = await api({ action: 'requestCode', email });
      challenge = reply.challenge;
      form.hidden = true;
      verify.reset();
      verify.hidden = false;
      verify.elements.code.focus();
      status.textContent = preview ? 'Demo code ready: 246810.' : 'Code sent. Check your inbox and spam folder.';
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  verify.addEventListener('submit', async event => {
    event.preventDefault();
    const button = verify.querySelector('[type=submit]');
    if (!challenge || button.disabled) return;
    button.disabled = true;
    const restart = document.querySelector('#worksheet-restart');
    restart.disabled = true;
    status.textContent = 'Checking your code...';
    try {
      access = await api({ action: 'verifyCode', challenge, code: verify.elements.code.value.trim() });
      challenge = null;
      form.reset();
      verify.reset();
      verify.hidden = true;
      unlock.hidden = true;
      status.textContent = 'Extra papers unlocked for this visit.';
      render();
      extended.querySelector('button')?.focus();
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; restart.disabled = false; }
  });
  document.querySelector('#worksheet-restart').addEventListener('click', () => {
    challenge = null;
    verify.hidden = true;
    verify.reset();
    form.hidden = false;
    form.elements.email.focus();
    status.textContent = '';
  });
  function option(select, value, label) {
    const el = document.createElement('option');
    el.value = value;
    el.textContent = label;
    select.append(el);
  }
  function subjects() {
    subjectFilter.replaceChildren();
    for (const [grade, key, name] of groups) {
      if (grade === classFilter.value) option(subjectFilter, key, name);
    }
    render();
  }
  function render() {
    const group = groups.find(([grade, key]) => grade === classFilter.value && key === subjectFilter.value);
    if (!group) return;
    const [grade, key, name, second] = group;
    if (trialUrl) {
      const subject = grade + ':' + key;
      if (trialUrl.searchParams.get('subject') !== subject) {
        trialUrl.searchParams.set('subject', subject);
        trialUrl.searchParams.delete('paper');
      }
      trial.href = trialUrl.href;
    }
    const links = [1, second].map(number => {
      const link = document.createElement('a');
      link.href = samplePath(grade, key, number);
      link.download = '';
      link.textContent = `Download Paper ${number} (PDF)`;
      if (trialUrl) link.addEventListener('click', () => {
        trialUrl.searchParams.set('paper', String(number));
        trial.href = trialUrl.href;
      });
      return link;
    });
    selection.textContent = name;
    results.replaceChildren(...links);
    more.textContent = `Two sample papers for Class ${grade} ${name}.`;
    if (second !== 2) more.append(' This subject uses Paper 4 as its second sample.');
    extended.replaceChildren();
    const items = (access?.items ?? []).filter(entry => entry.grade === grade && entry.subject === key);
    if (access) more.append(` ${items.length} bonus ${items.length === 1 ? 'paper' : 'papers'} available now.`);
    for (const entry of items) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-outline';
      button.textContent = entry.title;
      button.addEventListener('click', async () => {
        button.disabled = true;
        status.textContent = 'Preparing your PDF...';
        try {
          const file = await api({ action: 'download', token: access.token, key: entry.key });
          const bytes = Uint8Array.from(atob(file.data), c => c.charCodeAt(0));
          const url = URL.createObjectURL(new Blob([bytes], {type: 'application/pdf'}));
          const link = document.createElement('a');
          link.href = url;
          link.download = entry.key + '.pdf';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          status.textContent = 'Download ready.';
        } catch (error) { status.textContent = error.message; }
        finally { button.disabled = false; }
      });
      row.append(button);
      extended.append(row);
    }
  }
  for (const grade of new Set(groups.map(group => group[0]))) option(classFilter, grade, `Class ${grade}`);
  const requestedClass = new URLSearchParams(document.location.search).get('class');
  if (groups.some(([grade]) => grade === requestedClass)) classFilter.value = requestedClass;
  classFilter.addEventListener('change', subjects);
  subjectFilter.addEventListener('change', render);
  subjects();
  filters.hidden = false;
  selection.hidden = false;
};
module.exports.publicSubjects = () => groups.map(([grade, key, name, second]) => ({
  grade, key, name,
  papers: [1, second].map(number => ({ number, file: samplePath(grade, key, number) })),
}));

module.exports.publicSamples = () => module.exports.publicSubjects().flatMap(({ papers }) =>
  papers.map(({ file }) => file));
