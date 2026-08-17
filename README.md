# Kung Fu Master

Match recording and analytics for **ABU Robocon 2026** — Kung Fu Quest.

Live dashboard (Zones 1–3), paired red/blue courts, match modes, and post-match summary. Synced with Supabase.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

`.env.local`:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Run `supabase/setup-complete.sql` once in the Supabase SQL editor.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview production build |

## Deploy

Vite embeds `VITE_*` at **build time**. Set these on every host:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### Cloudflare Pages (primary)

1. Cloudflare Dashboard → Workers & Pages → Create → Connect GitHub (`kung-fu-master`)
2. Build command: `npm run build`
3. Output directory: `dist`
4. Add the two `VITE_*` variables → Deploy

SPA routing uses `public/_redirects`. Optional local preview: `npx wrangler pages dev dist`.

### Vercel (optional)

Uses `vercel.json`. Import the same repo, confirm framework Vite / output `dist`, add the same `VITE_*` variables, deploy.

### GitHub Pages (optional)

```bash
BASE_PATH=/kung-fu-master/ npm run build
```

## License

MIT
