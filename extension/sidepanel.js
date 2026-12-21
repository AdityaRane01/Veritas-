const DEFAULT_APP_URL = 'https://ais-pre-wcktr3hh6sttkcigevwatw-531079413786.asia-northeast1.run.app';
const claimEl = document.getElementById('claim');
const outEl = document.getElementById('out');

chrome.storage.local.get({ pendingClaim: '' }, (data) => {
  if (data.pendingClaim) {
    claimEl.value = data.pendingClaim;
    chrome.storage.local.remove('pendingClaim');
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.pendingClaim && changes.pendingClaim.newValue) {
    claimEl.value = changes.pendingClaim.newValue;
    chrome.storage.local.remove('pendingClaim');
  }
});

document.getElementById('open-full').addEventListener('click', () => {
  const txt = claimEl.value.trim();
  const target = txt
    ? `${DEFAULT_APP_URL}/?claim=${encodeURIComponent(txt)}#verify`
    : `${DEFAULT_APP_URL}/#verify`;
  chrome.tabs.create({ url: target });
});

document.getElementById('check').addEventListener('click', async () => {
  const txt = claimEl.value.trim();
  if (!txt) return;
  outEl.hidden = false;
  outEl.textContent = 'Checking live Wikipedia…';
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(txt)}&srlimit=3&format=json&origin=*`,
    );
    const json = await res.json();
    const hits = (json && json.query && json.query.search) || [];
    if (!hits.length) {
      outEl.textContent = 'No matching Wikipedia articles found. Open the full lab for multi-source verification.';
      return;
    }
    outEl.innerHTML = '';
    hits.forEach((h) => {
      const div = document.createElement('div');
      div.style.marginBottom = '8px';
      const a = document.createElement('a');
      a.href = `https://en.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = h.title + ' ↗';
      a.style.fontWeight = '700';
      const p = document.createElement('div');
      p.textContent = String(h.snippet || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      p.style.color = '#cbd5e1';
      div.appendChild(a);
      div.appendChild(p);
      outEl.appendChild(div);
    });
  } catch {
    outEl.textContent = 'Could not reach Wikipedia right now.';
  }
});
