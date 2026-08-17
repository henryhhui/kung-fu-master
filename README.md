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

Vite embeds `VITE_*` at **build time**. On Cloudflare Pages / Vercel:

1. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Production + Preview)
2. **Redeploy** so a new build picks them up

### Cloudflare Pages (primary)

Build command: `npm run build` · Output: `dist`  
SPA fallback: `public/_redirects`

### Vercel (optional)

Uses `vercel.json`. Same `VITE_*` vars, then redeploy.
## License

MIT
