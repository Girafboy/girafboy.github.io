const root = document.documentElement;
const language = document.querySelector('#language');
const chinese = () => root.lang === 'zh-CN';
const main = document.querySelector('#content');

function readPage(head, content) {
  const title = head.querySelector('title');
  const panel = content.querySelector('[data-page]');
  const meta = head.querySelectorAll('title, meta[name="description"], meta[property^="og:"], meta[property^="article:"], link[rel="canonical"], script[type="application/ld+json"]');
  return { panel, meta, path: panel.dataset.page, en: title.textContent, zh: title.dataset.zh };
}

let current = readPage(document.head, main);
const pages = new Map([[current.path, current]]);
for (const template of document.querySelectorAll('template.alternate')) {
  const page = readPage(template.content, template.content);
  pages.set(page.path, page);
}

// Each panel can start in the live page or in an inactive template.
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const home = pages.get('/').panel;
const giraffe = home.querySelector('button.giraffe');
let updateGiraffe;
if (giraffe) {
  import('/assets/giraffe.js?v=5')
    .then(({ installGiraffe }) => {
      updateGiraffe = installGiraffe(home, preference, marks[0]);
      updateGiraffe(current.path, question);
    })
    .catch(error => console.warn('Keeping the static giraffe.', error));
}

// Keep the header and the tablet-sized version of the motto in sync.
const marks = [document.querySelector('header .punctuation'), home.querySelector('.punctuation')].filter(Boolean);
let question = false;
function writeMarks() {
  for (const mark of marks) {
    mark.disabled = false;
    const label = question ? ['Restore the full stop', '把问号变回句号'] : ['Make the motto a question', '把标语变成问句'];
    mark.setAttribute('aria-label', label[+chinese()]);
    mark.setAttribute('aria-pressed', String(question));
    mark.querySelector('[lang="en"]').textContent = question ? '?' : '.';
    mark.querySelector('[lang="zh-CN"]').textContent = question ? '？' : '。';
  }
  updateGiraffe?.(current.path, question);
}
for (const mark of marks) {
  mark.addEventListener('click', () => {
    question = !question;
    writeMarks();
    if (!preference.matches) mark.animate?.([
      { transform: 'translateY(3px)', opacity: .25 },
      { transform: 'translateY(-4px)' },
      { transform: 'none', opacity: 1 }
    ], { duration: 360 });
  });
}

const essay = pages.get('/why-structure/').panel;
const control = essay.querySelector('#motion-control').content;
const sceneObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    entry.target.classList.toggle('offscreen', entry.intersectionRatio < .25);
  }
}, { threshold: .25 }) : null;

for (const figure of essay.querySelectorAll('figure')) {
  const scene = figure.querySelector('svg');
  const motion = control.querySelector('button').cloneNode(true);
  motion.setAttribute('aria-describedby', figure.querySelector('figcaption').id);
  figure.append(motion);
  function pauseScene(paused) {
    if (!paused) scene.classList.remove('still');
    scene.dataset.motion = paused ? 'paused' : 'playing';
    motion.classList.toggle('paused', paused);
  }
  if (preference.matches) scene.classList.add('still');
  pauseScene(preference.matches);
  motion.addEventListener('click', () => pauseScene(scene.dataset.motion !== 'paused'));
  preference.addEventListener('change', event => pauseScene(event.matches));
  if (sceneObserver) {
    scene.classList.add('offscreen');
    sceneObserver.observe(scene);
  }
}

const knowledge = pages.get('/what-is-knowledge/').panel;
const confidence = knowledge.querySelector('.confidence input');
const wordings = knowledge.querySelectorAll('.wording > div');
function reviseSentence() {
  const fraction = confidence.valueAsNumber / Number(confidence.max);
  const index = Math.round(fraction * (wordings.length - 1));
  for (const [i, wording] of wordings.entries()) {
    wording.setAttribute('aria-hidden', String(i !== index));
  }
  const sentence = wordings[index].querySelector(`[lang="${root.lang}"]`);
  confidence.setAttribute('aria-valuetext', sentence.textContent);
}
confidence.addEventListener('input', reviseSentence);
confidence.closest('label').hidden = false;
knowledge.querySelectorAll('[data-interactive]').forEach(el => el.hidden = false);

function setTitle() {
  document.title = chinese() ? current.zh : current.en;
  writeMarks();
  if (current.path === '/what-is-knowledge/') reviseSentence();
  if (typeof Intl.DisplayNames === 'function') {
    const regions = new Intl.DisplayNames([root.lang], { type: 'region' });
    for (const dot of document.querySelectorAll('.visits [data-region]')) {
      const name = regions.of(dot.dataset.region);
      const hits = dot.dataset.hits;
      dot.querySelector('title').textContent = chinese()
        ? `${name}（${hits} 次浏览）`
        : `${name} (${hits} ${hits === '1' ? 'view' : 'views'})`;
    }
  }
}
setTitle();
language.hidden = false;
language.addEventListener('click', () => {
  root.lang = chinese() ? 'en' : 'zh-CN';
  setTitle();
  try { localStorage.setItem('language', root.lang); } catch {}
});

function showPage(path) {
  const next = pages.get(path);
  if (!next || next === current) return;
  for (const tag of current.meta) tag.remove();
  document.head.append(...next.meta);
  main.replaceChildren(next.panel);
  current = next;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.pathname === path) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  setTitle();
}

// Keep ordinary URLs, modifier clicks, bookmarks and browser history working.
document.addEventListener('click', event => {
  const link = event.target.closest('header a, main a');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (link.origin !== location.origin || link.target || link.hash || link.search ||
      link.hasAttribute('download') || !pages.has(link.pathname)) return;
  event.preventDefault();
  if (link.href !== location.href) history.pushState(null, '', link.href);
  showPage(link.pathname);
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (event.detail === 0) main.focus({ preventScroll: true });
});

window.addEventListener('popstate', () => showPage(location.pathname));
window.addEventListener('hashchange', () => {
  if (location.pathname === '/' && location.hash === '#intuition') {
    history.replaceState(null, '', '/why-structure/');
    showPage(location.pathname);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
});
// Back/forward navigation may restore a page in the previously selected language.
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  try {
    const saved = localStorage.getItem('language');
    if (saved === 'en' || saved === 'zh-CN') root.lang = saved;
  } catch {}
  setTitle();
});

const sources = {
  growth: `@misc{kang2024scientific,
  title = {Scientific and technological knowledge grows linearly over time},
  author = {Kang, Huquan and Fu, Luoyi and Funk, Russell J. and Wang, Xinbing and Ding, Jiaxin and Liang, Shiyu and Wang, Jianghao and Zhou, Lei and Zhou, Chenghu},
  year = {2024},
  eprint = {2409.08349},
  archivePrefix = {arXiv},
  primaryClass = {physics.soc-ph},
  url = {https://arxiv.org/abs/2409.08349}
}`,
  knowledge: `@article{wang2023quantifying,
  title = {Quantifying knowledge from the perspective of information structurization},
  author = {Wang, Xinbing and Kang, Huquan and Fu, Luoyi and Yao, Ling and Ding, Jiaxin and Wang, Jianghao and Gan, Xiaoying and Zhou, Chenghu and Hopcroft, John E.},
  journal = {PLOS ONE},
  year = {2023},
  volume = {18},
  number = {1},
  pages = {e0279314},
  doi = {10.1371/journal.pone.0279314}
}`
};

function essayBibTeX(panel, key, doi) {
  const title = panel.querySelector('.essay-heading h1 [lang="en"]').textContent;
  const year = panel.querySelector('.essay-heading time').dateTime.slice(0, 4);
  return `@misc{${key},
  author = {Kang, Huquan},
  title = {${title}},
  year = {${year}},
  publisher = {Zenodo},
  doi = {${doi}},
  url = {https://doi.org/${doi}}
}`;
}

const modal = document.querySelector('#citation');
if (modal?.showModal) {
  const citation = modal.querySelector('code');
  const feedback = modal.querySelector('#feedback');

  for (const { panel } of pages.values()) {
    for (const trigger of panel.querySelectorAll('[data-cite]')) {
      trigger.hidden = false;
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const { cite } = trigger.dataset;
        const doi = trigger.closest('[data-doi]')?.dataset.doi;
        citation.textContent = doi ? essayBibTeX(panel, cite, doi) : sources[cite];
        feedback.textContent = '';
        modal.showModal();
        citation.parentElement.scrollTop = 0;
      });
    }
  }

  modal.querySelector('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(citation.textContent);
      feedback.textContent = chinese() ? '已复制' : 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(citation);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = chinese() ? '已选中，请手动复制' : 'Text selected for manual copying';
    }
  });
}

// Count only canonical, public page loads, never previews or language changes.
async function countVisit() {
  const pixel = new Image();
  pixel.referrerPolicy = 'origin';
  pixel.src = 'https://librecounter.org/hidden.svg';

  // Vercount uses a first-visit flag. Store no visitor identifier or page history.
  const key = 'homepage-visited';
  let firstVisit = true;
  try { firstVisit = localStorage.getItem(key) !== '1'; } catch {}
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch('https://events.vercount.one/api/v2/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      body: JSON.stringify({ url: document.querySelector('link[rel="canonical"]').href, isNewUv: firstVisit }),
      signal: controller.signal
    });
    if (!response.ok) return;
    const { status, data } = await response.json();
    if (status !== 'success' || !data) return;
    const views = Number(data.site_pv);
    const visitors = Number(data.site_uv);
    if (![views, visitors].every(n => Number.isSafeInteger(n) && n > 0) || visitors > views) return;
    try { localStorage.setItem(key, '1'); } catch {}
    if (!document.querySelector('.visits')) return;
    document.querySelector('#views').textContent = views.toLocaleString('en-US');
    document.querySelector('#readers').textContent = visitors.toLocaleString('en-US');
    document.querySelector('.visits figcaption').hidden = false;
  } catch {
    // Leave the totals hidden if a network filter or timeout blocks the request.
  } finally {
    clearTimeout(timeout);
  }
}

const redirecting = location.pathname === '/' && location.hash === '#intuition';
if (location.origin === 'https://girafboy.github.io' && window === window.top && !redirecting) {
  if (document.prerendering) {
    document.addEventListener('prerenderingchange', countVisit, { once: true });
  } else {
    countVisit();
  }
}
