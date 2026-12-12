const API = window.TenraiAPI;
const el = id => document.getElementById(id);
const catalog = el('catalog');
const number = new Intl.NumberFormat('id-ID');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
}[char]));

const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><rect width="400" height="600" fill="#201e2a"/><circle cx="200" cy="270" r="74" fill="none" stroke="#ffb347" stroke-width="2"/><text x="200" y="285" text-anchor="middle" fill="#f5f1e8" font-family="Georgia,serif" font-size="34">T</text><text x="200" y="470" text-anchor="middle" fill="#a8a1b0" font-family="monospace" font-size="13">NO POSTER</text></svg>`;
const FALLBACK_IMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fallbackSvg);

const state = {
  mode: 'top', q: '', page: 1, hasNext: false, loading: false,
  items: [], controller: null, detailCache: new Map(), lastFocus: null
};

const imageFor = item => item?.images?.webp?.large_image_url
  || item?.images?.jpg?.large_image_url
  || item?.images?.jpg?.image_url
  || FALLBACK_IMG;

const titleFor = item => item?.title_english || item?.title || 'Tanpa judul';
const formatNumber = value => value === null || value === undefined ? '—' : number.format(value);
const cleanSynopsis = text => String(text || '').replace(/\s*\[Written by MAL Rewrite\]\s*$/i, '').trim()
  || 'Sinopsis belum tersedia untuk judul ini.';

function pill(text, tone = '') {
  return `<span class="pill ${tone ? 'pill--' + tone : ''}">${esc(text)}</span>`;
}

function piece(label, value) {
  return `<div class="meta-cell"><span>${esc(label)}</span><strong>${esc(value || '—')}</strong></div>`;
}

function tagList(items) {
  if (!Array.isArray(items) || !items.length) return '<span class="muted mono">—</span>';
  return items.map(item => pill(item.name || '')).join(' ');
}

function cardTemplate(item) {
  const title = titleFor(item);
  const score = item.score === null || item.score === undefined ? '—' : Number(item.score).toFixed(2);
  const rank = item.rank ? '#' + item.rank : null;
  const status = item.airing ? 'Airing' : (item.status || '').replace('Finished Airing', 'Selesai');

  return `<button type="button" class="card" data-detail-id="${esc(item.mal_id)}" aria-label="Lihat detail ${esc(title)}">
    <div class="card-poster">
      <img src="${esc(imageFor(item))}" alt="" loading="lazy" data-fallback="true">
      <div class="card-shade"></div>
      ${rank ? `<span class="card-rank">${esc(rank)}</span>` : ''}
      <span class="card-score">★ ${esc(score)}</span>
    </div>
    <div class="card-body">
      <h3>${esc(title)}</h3>
      <p class="card-alt mono">${esc(item.title_japanese || item.title)}</p>
      <div class="card-pills">${pill(item.type || '—')}${pill(status, item.airing ? 'mint' : '')}${item.year ? pill(item.year) : ''}</div>
    </div>
  </button>`;
}

function skeletonCards() {
  catalog.innerHTML = Array.from({ length: 12 }, () => `<div class="skeleton-card"><div class="skeleton-poster"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div>`).join('');
}

function searchLoader() {
  catalog.innerHTML = '<div class="search-loader" role="status" aria-label="Memuat hasil pencarian"><span class="search-loader-spinner" aria-hidden="true"></span></div>';
}

function modeLabel() {
  return {
    top: 'Top Rated',
    airing: 'Sedang tayang',
    season: 'Musim ini',
    search: state.q ? `Hasil “${state.q}”` : 'Pencarian'
  }[state.mode];
}

function renderCatalog() {
  catalog.innerHTML = state.items.map(cardTemplate).join('');
  el('stat-count').textContent = String(state.items.length);
  el('result-label').textContent = state.items.length
    ? `${modeLabel()} · halaman ${state.page}`
    : `${modeLabel()} · tidak ada hasil`;
  el('load-more').classList.toggle('is-hidden', !state.hasNext);
  el('end-note').classList.toggle('is-hidden', state.hasNext || state.items.length === 0);

  if (!state.items.length) {
    catalog.innerHTML = `<div class="state-box">
      <h2>Tidak ada judul ditemukan.</h2>
      <p>Coba kata kunci lain atau kembali ke daftar Top.</p>
      <button type="button" id="empty-top" class="btn-outline">Lihat Top anime</button>
    </div>`;
  }
}

function showCatalogError(error) {
  catalog.innerHTML = `<div class="state-box state-box--error">
    <h2>Gagal memuat katalog.</h2>
    <p>${esc(error.message)}</p>
    ${error.status === 429 && error.retryAfter ? `<p class="amber mono">Coba lagi setelah ${esc(error.retryAfter)} detik.</p>` : ''}
    <button type="button" id="retry-catalog" class="btn-outline">Coba lagi</button>
  </div>`;
  el('result-label').textContent = 'Permintaan gagal';
  el('load-more').classList.add('is-hidden');
  el('end-note').classList.add('is-hidden');
}

async function loadCatalog(reset = false) {
  if (state.loading && !reset) return;
  if (state.controller) state.controller.abort();
  const controller = new AbortController();
  state.controller = controller;
  state.loading = true;
  if (reset) {
    state.page = 1;
    state.items = [];
    state.hasNext = false;
    if (state.mode === 'search') searchLoader();
    else skeletonCards();
  }
  el('load-more').textContent = 'Memuat...';

  try {
    const body = await API.getCatalog({
      mode: state.mode,
      q: state.q,
      type: el('type-filter').value,
      sort: el('sort-filter').value,
      page: state.page,
      signal: controller.signal
    });
    const rows = Array.isArray(body.data) ? body.data : [];
    state.items = reset ? rows : state.items.concat(rows);
    state.hasNext = Boolean(body.pagination?.has_next_page);
    renderCatalog();
  } catch (error) {
    if (error.name !== 'AbortError') showCatalogError(error);
  } finally {
    if (state.controller === controller) {
      state.loading = false;
      el('load-more').textContent = 'Muat lebih banyak';
    }
  }
}

function activateMode(mode, query = '') {
  state.mode = mode;
  state.q = mode === 'search' ? query : '';
  el('search-input').value = state.q;
  document.querySelectorAll('.mode-tab').forEach(button => {
    button.setAttribute('aria-selected', String(button.dataset.mode === mode));
  });
  loadCatalog(true);
}

function modeHash(mode, query = '') {
  const route = mode === 'top' ? 'top-rated' : mode;
  const params = new URLSearchParams();
  if (mode === 'search' && query) params.set('q', query);
  const search = params.toString();
  return `#${route}${search ? `?${search}` : ''}`;
}

function setMode(mode, query = '') {
  const hash = modeHash(mode, query);
  if (window.location.hash === hash) {
    syncModeFromHash();
  } else {
    window.location.hash = hash;
  }
}

function syncModeFromHash() {
  const hash = window.location.hash.slice(1);
  const separator = hash.indexOf('?');
  const route = separator === -1 ? hash : hash.slice(0, separator);
  const routeModes = {
    'top-rated': 'top',
    airing: 'airing',
    season: 'season',
    search: 'search',
  };
  const mode = routeModes[route];

  if (!mode) {
    if (window.location.hash !== '#top-rated') {
      window.location.hash = '#top-rated';
      return;
    }
    activateMode('top');
    return;
  }

  const query = mode === 'search' && separator !== -1
    ? new URLSearchParams(hash.slice(separator + 1)).get('q') || ''
    : '';
  activateMode(mode, query);
}

function skeletonDetail() {
  return `<p id="modal-title" class="sr-only">Memuat detail</p><div class="detail-grid"><div class="skeleton-poster"></div><div><div class="skeleton-line tall"></div><div class="skeleton-line short"></div><div class="detail-skeleton-lines">${Array.from({ length: 6 }, () => '<div class="skeleton-line"></div>').join('')}</div></div></div>`;
}

function detailTemplate(anime) {
  const title = titleFor(anime);
  const alternative = [anime.title, anime.title_japanese].filter(Boolean).filter(value => value !== title).join(' · ');
  const score = anime.score === null || anime.score === undefined ? '—' : Number(anime.score).toFixed(2);
  const streaming = Array.isArray(anime.streaming) && anime.streaming.length
    ? anime.streaming.map(site => `<a href="${esc(site.url)}" target="_blank" rel="noopener noreferrer">${esc(site.name)} ↗</a>`).join('')
    : '<span class="muted">Tidak ada tautan streaming tercatat.</span>';
  const trailer = anime.trailer?.embed_url
    ? `<a href="${esc(anime.trailer.url || anime.trailer.embed_url)}" target="_blank" rel="noopener noreferrer" class="btn-solid">Tonton trailer ↗</a>`
    : '';

  return `<div class="detail-grid">
    <div>
      <img class="detail-poster" src="${esc(imageFor(anime))}" alt="Poster ${esc(title)}" data-fallback="true">
      <div class="detail-pills">${pill(anime.type || '—')}${pill(anime.airing ? 'Airing' : 'Tidak airing', anime.airing ? 'mint' : '')}</div>
    </div>
    <div class="detail-main">
      <p class="eyebrow">MAL #${esc(anime.mal_id)}</p>
      <h2 id="modal-title">${esc(title)}</h2>
      ${alternative ? `<p class="detail-alt">${esc(alternative)}</p>` : ''}
      <div class="meta-grid">
        ${piece('Skor', score)}
        ${piece('Peringkat', anime.rank ? '#' + anime.rank : '—')}
        ${piece('Episode', anime.episodes ?? '—')}
        ${piece('Status', anime.status || '—')}
        ${piece('Members', formatNumber(anime.members))}
        ${piece('Favorit', formatNumber(anime.favorites))}
        ${piece('Musim', anime.season && anime.year ? `${anime.season} ${anime.year}` : (anime.year || '—'))}
        ${piece('Durasi', anime.duration || '—')}
      </div>
      <section class="detail-section">
        <h3>Sinopsis</h3>
        <p class="synopsis">${esc(cleanSynopsis(anime.synopsis))}</p>
      </section>
      <div class="detail-columns">
        <section class="detail-section"><h3>Genre</h3><div class="detail-pills">${tagList(anime.genres)}</div></section>
        <section class="detail-section"><h3>Studio</h3><div class="detail-pills">${tagList(anime.studios)}</div></section>
      </div>
      <section class="detail-section">
        <h3>Tautan streaming</h3>
        <div class="stream-links">${streaming}</div>
      </section>
      <div class="detail-actions">
        ${trailer}
        <a href="${esc(anime.url)}" target="_blank" rel="noopener noreferrer" class="btn-outline">Halaman MAL ↗</a>
      </div>
    </div>
  </div>`;
}

function openModal() {
  el('modal').hidden = false;
  document.body.classList.add('is-locked');
  el('modal-close').focus();
}

function closeModal() {
  el('modal').hidden = true;
  document.body.classList.remove('is-locked');
  if (state.lastFocus && document.contains(state.lastFocus)) state.lastFocus.focus();
}

async function openDetail(id, trigger) {
  state.lastFocus = trigger;
  el('modal-body').innerHTML = skeletonDetail();
  openModal();
  try {
    let anime = state.detailCache.get(id);
    if (!anime) {
      const body = await API.getAnimeDetail(id);
      anime = body.data;
      state.detailCache.set(id, anime);
    }
    el('modal-body').innerHTML = detailTemplate(anime);
  } catch (error) {
    el('modal-body').innerHTML = `<div class="state-box state-box--error">
      <h2 id="modal-title">Detail tidak dimuat.</h2>
      <p>${esc(error.message)}</p>
      <button type="button" id="retry-detail" data-id="${esc(id)}" class="btn-outline">Coba lagi</button>
    </div>`;
  }
}

document.addEventListener('error', event => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.dataset.fallback && img.src !== FALLBACK_IMG) img.src = FALLBACK_IMG;
}, true);

catalog.addEventListener('click', event => {
  const card = event.target.closest('[data-detail-id]');
  if (card) openDetail(card.dataset.detailId, card);
  if (event.target.closest('#empty-top')) setMode('top');
  if (event.target.closest('#retry-catalog')) loadCatalog(true);
});

el('catalog-status').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'load-more') {
    state.page += 1;
    loadCatalog(false);
  }
});

el('modal-body').addEventListener('click', event => {
  const button = event.target.closest('#retry-detail');
  if (button) openDetail(button.dataset.id, state.lastFocus);
});

el('search-form').addEventListener('submit', event => {
  event.preventDefault();
  const query = el('search-input').value.trim();
  setMode(query ? 'search' : 'top', query);
});

el('mode-tabs').addEventListener('click', event => {
  const button = event.target.closest('.mode-tab');
  if (button) setMode(button.dataset.mode, state.q);
});

el('type-filter').addEventListener('change', () => loadCatalog(true));
el('sort-filter').addEventListener('change', () => loadCatalog(true));

el('modal-close').addEventListener('click', closeModal);
el('modal-backdrop').addEventListener('click', closeModal);

document.addEventListener('keydown', event => {
  if (el('modal').hidden) return;
  if (event.key === 'Escape') {
    closeModal();
    return;
  }
  if (event.key !== 'Tab') return;
  const focusable = Array.from(el('modal').querySelectorAll('a[href], button:not([disabled])')).filter(node => node.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

window.addEventListener('hashchange', syncModeFromHash);
syncModeFromHash();
