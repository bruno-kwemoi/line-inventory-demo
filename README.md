# LINE Inventory Register — working demo

LIFF registration form + Messaging API webhook, wired together. Photo → structured
form → appraisal-ticket confirmation pushed back into the LINE chat.

## What's real vs. stubbed

- **Real**: webhook signature verification, event handling (image/text/postback),
  LIFF profile resolution, form → API → push-confirmation round trip, rich menu
  setup script.
- **Stubbed for the demo**: `lib/db.ts` writes to a JSON file on disk, not a real
  database. This works for `npm run dev` locally but **will not persist reliably
  once deployed to Vercel** (serverless filesystems are ephemeral). Swap it for
  Postgres/Supabase/PlanetScale before this goes further than a demo — the
  function signatures (`listItems`, `createItem`, `updateItemStatus`,
  `weeklySummary`) are the contract the rest of the app calls, so keep those
  the same and only change the internals.
- Photo bytes are downloaded from LINE in the webhook handler but not
  re-uploaded anywhere (there's a `TODO` in `app/api/webhook/route.ts`) — wire
  in S3/GCS/R2 there when you're ready.

## 1. Install

```bash
npm install
```

## 2. Configure LINE

You said you already have credentials — here's exactly where they plug in.

1. In the **LINE Developers Console**, open your Messaging API channel.
2. Copy the **Channel access token** (issue a long-lived one under
   Messaging API tab) and **Channel secret** (Basic settings tab) into
   `.env.local` (copy `.env.example` first).
3. LINE no longer allows adding a LIFF app directly to a Messaging API
   channel (removed in 2020). Instead, on the same **provider** (e.g. your
   "Wellna" provider), create a second channel of type **LINE Login** —
   App type: Web app. Creating it under the same provider as your
   Messaging API channel is what matters: LINE guarantees the same user
   gets the same `userId` across both, so no separate linking step is
   needed for this app's purposes.
4. In that LINE Login channel's **LIFF** tab, add a LIFF app:
   - Endpoint URL: `https://<your-deployed-domain>/register` (use an ngrok
     URL for local testing, e.g. `https://abcd1234.ngrok.io/register`)
   - Size: `Full`
   - Scopes: `profile`
5. Copy the generated LIFF ID into `NEXT_PUBLIC_LIFF_ID`.

## 3. Run locally

```bash
npm run dev
```

The webhook needs a public HTTPS URL for LINE to reach it, so for local
testing tunnel it:

```bash
ngrok http 3000
```

Then in the console, set the **Webhook URL** (Messaging API tab) to
`https://<ngrok-domain>/api/webhook` and turn "Use webhook" on. Use the
**Verify** button there to confirm the signature check in
`app/api/webhook/route.ts` is passing.

## 4. Try the flow

1. Add the Official Account as a friend (QR code is in the console).
2. Send it a photo → bot replies with a LIFF link.
3. Tap the link → fills out brand/price/condition/store → submits.
4. A ticket-style confirmation card pushes back into the chat.

## 5. Rich menu (the "New Item / Check Stock / Sold / Transfer" buttons)

```bash
# put a 2500x843px PNG at scripts/rich-menu.png first
LINE_CHANNEL_ACCESS_TOKEN=xxx NEXT_PUBLIC_LIFF_ID=xxx npm run setup-rich-menu
```

Re-run this any time you change button positions — LINE requires a new
`richMenuId` per layout, menus aren't editable in place.

## 6. Deploy

Push to Vercel as normal. After deploying:

- Update the LIFF Endpoint URL (on the LINE Login channel's LIFF tab) to the
  real production URL.
- Update the Messaging API Webhook URL to `https://<prod-domain>/api/webhook`.
- Set `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `NEXT_PUBLIC_LIFF_ID`,
  and `OWNER_LINE_USER_IDS` as Vercel env vars.
- Swap `lib/db.ts` for a real database before relying on this beyond a demo.

## Where things live

```
app/api/webhook/route.ts     bot backend — receives LINE events
app/api/inventory/route.ts   LIFF form posts here; pushes confirmation card
app/api/push-report/route.ts weekly owner summary, trigger via cron
app/register/page.tsx        the LIFF form itself
lib/line.ts                  Messaging API client + signature verification
lib/liff-client.ts           client-side LIFF init / profile hook
lib/db.ts                    demo datastore — replace before production
lib/schema.ts                shared Zod schema (form + API validate the same shape)
scripts/setup-rich-menu.mjs  one-time rich menu creation/upload
```
