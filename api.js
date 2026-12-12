window.TenraiAPI = (() => {
  const BASE_URL = 'https://api.tenrai.org/v1';
  const LIMIT = 50;

  async function request(path, { signal } = {}) {
    let response;

    try {
      response = await fetch(`${BASE_URL}${path}`, { signal });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error('Jaringan tidak tersedia. Periksa koneksi lalu coba lagi.');
    }

    let body = null;

    try {
      body = await response.json();
    } catch (_) {
      // The response body may not be valid JSON.
    }

    if (!response.ok) {
      const error = new Error(body?.message || body?.error || `HTTP ${response.status}`);
      error.status = response.status;
      error.retryAfter = response.headers.get('Retry-After');
      throw error;
    }
    return body || {};
  }

  function catalogPath(options = {}) {
    const mode = options.mode || 'top';
    const orderBy = options.sort || 'score';
    const params = new URLSearchParams({
      limit: String(LIMIT),
      sfw: 'true',
      page: String(options.page || 1),
    });

    if (orderBy !== 'score') {
      params.set('order_by', orderBy);
      params.set('sort', orderBy === 'title' ? 'asc' : 'desc');
    }

    if (mode === 'top' && orderBy === 'score') return `/top/anime?${params}`;
    if (mode === 'season') {
      if (options.type) params.set('filter', options.type);
      return `/seasons/now?${params}`;
    }

    if (mode === 'airing') {
      params.set('status', 'airing');
      if (orderBy === 'score') {
        params.set('order_by', 'score');
        params.set('sort', 'desc');
      }
    }

    if (mode === 'search' && options.q) params.set('q', options.q);
    if (options.type) params.set('type', options.type);

    return `/anime?${params}`;
  }

  async function getCatalog(options = {}) {
    const { signal, ...rest } = options;
    return request(catalogPath(rest), { signal });
  }

  async function getAnimeDetail(id) {
    return request(`/anime/${encodeURIComponent(id)}/full`);
  }

  return {
    getCatalog,
    getAnimeDetail,
  };
})();
