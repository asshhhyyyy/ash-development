# Ash Development — setup

**Quick path:** edit the 4 `PUBLIC_` values in `.env` (the only file you edit). Add 4 server secrets in Supabase → Edge Functions → Secrets: `ROBLOX_CLIENT_ID`, `ROBLOX_CLIENT_SECRET`, `ROBLOX_REDIRECT_URI`, `SITE_URL` (plus `RESEND_API_KEY` later). Deploy the two functions, run `supabase/schema.sql`, push to GitHub Pages.

1. **Supabase**: create a project. SQL Editor → run `supabase/schema.sql` (creates tables, RLS, rate limiter, private `paid-files` bucket).
2. **Roblox OAuth**: create an app at create.roblox.com → OAuth 2.0 Apps. Redirect URI = your GitHub Pages URL. Scopes: `openid profile`. Copy client ID/secret. (Roblox may require app review for public use.)
3. **Secrets**: add them in the Supabase dashboard (never in `.env`, which is public).
4. **Deploy functions**: `supabase functions deploy roblox-auth secure-download`.
5. **Frontend**: edit the `PUBLIC_` values in `.env`. Push to GitHub → Settings → Pages.
6. **First admin**: log in once with Roblox, then in SQL editor:
   `update profiles set role='admin' where roblox_id='YOUR_ROBLOX_ID';`
7. **Test**: submit a commission → set status/price (SQL or future admin UI) → customer submits payment ref → admin runs `select verify_payment('<payment id>');` → insert a `delivered_files` row with `available=true` → customer downloads via `downloadFile(id)`. Before verification the function returns 403.

## Not built yet
Admin dashboard UI (admin actions currently via SQL/RPC), email (Resend) function, abuse-report/support forms UI, full policy pages, file upload UI, and Supabase `config.toml`.
Note: `abuse_reports.admin_notes` is readable by the reporter under the current policy — expose reports to customers through a column-limited view before launch.
