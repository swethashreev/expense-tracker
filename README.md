# Moneta — Expense Tracker

A responsive personal finance dashboard built with React, Vite, Supabase Auth/Postgres, and Recharts.

## Run locally

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL Editor.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project API settings. The anon/publishable key is intended for browser use; never use a service-role key here.
3. Install dependencies with `npm install`.
4. Start the app with `npm run dev`.

If Supabase is not configured, the app displays a setup notice rather than inventing sample financial records.

## Supabase setup

Enable Email authentication in Supabase. For password reset links, add the deployed app URL and local URL (for example `http://localhost:5173`) to **Authentication → URL Configuration → Redirect URLs**. Email confirmation behavior is controlled in the Supabase Auth settings.

The schema creates `transactions` and `budgets`, enables row-level security, and restricts every operation to `auth.uid() = user_id`. All dashboard totals, category summaries, charts, and history are calculated from the signed-in user's database records.

## Deploy

Build with `npm run build`; serve the generated `dist/` directory with any static host (Vercel, Netlify, Cloudflare Pages, etc.). Configure both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build-time environment variables and add the public site URL to Supabase's redirect allowlist. For SPA hosting, configure unknown paths to fall back to `index.html`.

Deployed successfully using Cloudflare Workers.
