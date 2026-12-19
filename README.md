# 90 Second Stories

A customer tells a true story. We turn it into a 90-second animated film (3D animated or claymation) for $39.

## How it works

1. `POST /api/stories` saves the story and up to 5 photos, writes the scenes and draws the characters. Internal until the funnel exists.
2. `/story/[id]` shows the preview and opens the Whop checkout.
3. Whop calls `/api/webhooks/whop` when the payment succeeds. The film starts and the page asks for an email.
4. `/api/worker` runs every minute, carries on any unfinished film, and emails the link when it is ready.

The engine in `lib/` comes from the studio (`distribute.to`, commit 539a8b8), manual flow. Its system prompts are unchanged.
The product steps stay in the code but never run, because a story never has a product attached.

## Set up

1. Run the file in `supabase/migrations` on a new Supabase project.
2. Fill in the variables from `.env.example` in Vercel. The one-minute cron needs a Pro plan.
3. In Whop, add a webhook for `payment.succeeded` to `https://YOUR-DOMAIN/api/webhooks/whop`.

## Check

`npm run typecheck`, `npm run lint`, `npm test`

If a paid film fails, retry it without charging again:
`POST /api/stories/<id>/retry` with the header `Authorization: Bearer <CRON_SECRET>`.
