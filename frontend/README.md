# Unified Frontend - Waste-Hunter + FreshShare AI

Single React 19 + TypeScript + Vite + Tailwind CSS 4 project with two HTML entries:

- `index.html` (`src/main.tsx`) - Waste-Hunter store app (BrowserRouter) at `/`
- `freshshare.html` (`src/freshshare/main.tsx`) - FreshShare donor/NGO app (HashRouter) at
  `/freshshare.html`

## Run

```bash
npm install
npm run dev
```

`VITE_API_BASE_URL` defaults to `http://127.0.0.1:8000`. The FreshShare entry appends
`/api/v1` automatically. See `.env.example`.

## Build

```bash
npm run build     # tsc -b && vite build -> dist/index.html + dist/freshshare.html
```
