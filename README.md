# Tenrai Katalog — Frontend Bun

Frontend statis tanpa dependency. Bun dipakai sebagai runtime server statis; HTML, CSS, dan JS tetap di-browser.

## Jalankan

```bash
bun run start
```

Lalu buka `http://localhost:3000`. Mode watch: `bun run dev`. Port bisa diganti: `PORT=4173 bun run start`.

## Struktur

- `server.js` — static server dengan `Bun.serve`
- `index.html` — markup halaman
- `styles.css` — styling
- `api.js` — fetch wrapper Tenrai API + error handling
- `app.js` — state, render, pencarian, modal detail

Data berasal dari [Tenrai API](https://api.tenrai.org/documentation), tidak resmi MyAnimeList.
