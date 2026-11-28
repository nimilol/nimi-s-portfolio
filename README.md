# Nimi portfolio

A single-page portfolio (sand and terracotta, cobalt section titles) with an admin at `/admin`.

- **Stack:** Next.js 16 on Vercel, Supabase (Auth, Postgres, Storage).
- **Content:** every section is read from Supabase on each visit, so admin edits go live with no redeploy.
- **Admin:** `/admin`, email and password. Only `ADMIN_EMAIL` gets in, and sign-ups are blocked in the database.

| Path | What it is |
| --- | --- |
| `app/page.tsx`, `components/site/` | Public page. `Site.tsx` renders the markup, `behaviour.ts` adds the nav, rings, diamond, reveals, popup |
| `app/site.css` | All public styles |
| `app/admin/`, `components/admin/` | Admin login, password reset, one tab per section |
| `lib/schema.ts` | Every editable table, field and tab (the server actions only write what is listed here) |
| `supabase/schema.sql` | Tables, RLS, storage buckets, sign-up lock (already applied) |
| `proxy.ts` | Sends anyone who is not the admin away from `/admin` |

Env vars (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key), `ADMIN_EMAIL`. No service-role key is used anywhere.
