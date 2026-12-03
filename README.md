# Family Moments

Website for the Family Moments parent–child AI workshop (Session 1). Three small AI tools (Draw it, Write it, Change it) and a static sample book. No accounts, no photo uploads, nothing stored on the server.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in CF_ACCOUNT_ID, CF_API_TOKEN, ADMIN_KEY
npm run dev                  # http://localhost:3000
```

## Checks

```bash
npm test          # unit tests (validation, prompt, rate limits, Cloudflare error mapping)
npm run lint
npm run build

# Against a running dev server, with real Cloudflare credentials in .env.local:
node --env-file=.env.local scripts/eval-text.mjs http://localhost:3000
```

`/change/all-covers` shows every cover layout × border for a visual check (not linked from the site).

## Adding a Draw it style

Add one item to `src/lib/draw-styles.ts` and push. Nothing else needs to change.

## Deployment

Vercel, deployed from the GitHub repository. Set the variables from `.env.example` in the Vercel project settings.
