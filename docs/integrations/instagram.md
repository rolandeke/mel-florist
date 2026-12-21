# Instagram feed

The homepage shows the shop's six most recent Instagram posts, each linking to the post on
Instagram, with a "Follow @…" link. It appears only once Instagram is connected and a sync has
stored posts; otherwise the section is hidden.

## How it works

- Meta's **Instagram API with Instagram Login** (`graph.instagram.com/v27.0`), read on
  21 December 2026 at developers.facebook.com/docs/instagram-platform.
- After a homepage visit, if the posts are more than an hour old, the server fetches the account
  (`GET /me?fields=user_id,username`), its media list (`GET /<user id>/media`) and each post
  (`GET /<media id>?fields=id,caption,media_type,media_url,permalink,thumbnail_url,timestamp`).
  Videos use their thumbnail; carousels use their first picture (`GET /<media id>/children`).
- Instagram's image links expire and the site never loads images from another host, so each image
  is copied, re-encoded to a 640×640 WebP and served from `/instagram/<id>`. Only the six newest
  posts are kept; older posts and posts deleted on Instagram are removed at the next sync.
- The long-lived token lasts 60 days from its last refresh. The site refreshes it weekly
  (`GET /refresh_access_token?grant_type=ig_refresh_token`) and stores the new one in the database.
  The token is never sent to the browser or logged.
- If Instagram cannot be reached, the posts already stored stay up and the error is recorded in
  `instagram_account.last_error`; the next attempt waits an hour.

Code: `src/features/instagram/service.ts`, `src/components/storefront/instagram-feed.tsx`,
`src/app/instagram/[id]/route.ts`. Tests: `tests/integration/instagram.test.ts`.

## Connecting the account

1. The Instagram account must be a **professional** account (Business or Creator): Instagram app →
   Settings → Account type and tools. No Facebook Page is needed.
2. At developers.facebook.com, create an app and add the **Instagram** product with
   **Instagram API with Instagram Login**. Add the shop's Instagram account as an Instagram tester
   (or sign in with it) — Standard Access is enough for an account you own or manage, so no Meta
   App Review is needed.
3. In the app's Instagram settings, **Generate token** for the account (permission
   `instagram_business_basic`). The generated token is long-lived (60 days).
4. Set `INSTAGRAM_ACCESS_TOKEN` in Vercel (Production, and Preview if wanted) and redeploy. A
   new value replaces the stored token automatically.
5. Visit the homepage once; the posts appear on a following visit, within a minute or so.

## Database

The tables come from migration `0002`. Apply it to each hosted database before deploying:
`pnpm demo:hosted:setup` (client demo), `pnpm demo:preview:setup` (preview), `pnpm live:setup`
(live shop). Without it the section simply stays hidden.

## Not confirmed

- Whether the media list is always newest first (the code sorts by `timestamp` itself).
- Whether `limit` is supported on the media list (the code takes the first page and uses 12 IDs).
