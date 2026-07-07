# LINE Inventory Register — working demo

LIFF registration form + Messaging API webhook, wired together. Photo → structured
form → appraisal-ticket confirmation pushed back into the LINE chat.

## What's real vs. stubbed

- **Real**: webhook signature verification, event handling (image/text/postback/follow),
  LIFF profile resolution, form → API → push-confirmation round trip, rich menu
  setup script, the menu/inventory/sell/transfer chat flows, PocketBase-backed storage.
- **Stubbed for the demo**: photo bytes are downloaded from LINE in the webhook
  handler but not re-uploaded anywhere (there's a `TODO` in
  `app/api/webhook/route.ts`) — wire in S3/GCS/R2 there when you're ready.
  `photoDataUrls` is stored as an array of base64 strings in the meantime,
  fine for a demo, not for real photo volume.

## PocketBase setup

1. Run PocketBase (self-hosted binary, Fly.io, PocketHost.io, etc.) and create
   your first superuser: `./pocketbase superuser create you@example.com yourpassword`
2. In the PocketBase dashboard, create a collection named **`items`** with:
   | field | type |
   |---|---|
   | category | text (or select, matching `CATEGORIES` in `lib/schema.ts`) |
   | brand | text, optional |
   | productName | text |
   | price | number |
   | condition | text (or select: S / A / B / C) |
   | store | text (or select, matching `STORES` in `lib/schema.ts`) |
   | status | text (or select: in_stock / sold) |
   | metalType | text, optional (or select, matching `METAL_TYPES`) |
   | metalPurity | text, optional — e.g. "18K", "PT950", "925" |
   | metalWeight | number, optional — grams |
   | gemstoneType | text, optional (or select, matching `GEMSTONE_TYPES`) |
   | caratWeight | number, optional |
   | gemstoneClarity | text, optional |
   | gemstoneColor | text, optional |
   | certification | text, optional — GIA/AGS report number, hallmark, etc. |
   | notes | text, optional |
   | lineUserId | text |
   | photoDataUrls | json, optional — array of base64 previews |

   `id` and `created` are automatic — `created` doubles as `registeredAt`.
3. Leave the collection's **List/View/Create/Update API rules blank** (superusers
   only). This app authenticates as a superuser (see `lib/pocketbase.ts`), so
   nothing else needs public access — leaving the rules open would let anyone
   with the collection URL read or write your inventory.
4. Set `POCKETBASE_URL`, `POCKETBASE_ADMIN_EMAIL`, `POCKETBASE_ADMIN_PASSWORD`
   in `.env.local`.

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

1. Add the Official Account as a friend (QR code is in the console) — you'll
   get the menu (New Item / Inventory) right away.
2. **New Item**: send a photo in chat, or tap the menu button → fills out
   brand/price/condition/store → submits → a ticket-style confirmation card
   pushes back into the chat.
3. **Inventory**: tap the menu button → pick a store → see its in-stock
   items as swipeable cards, each with **Sold** and **Transfer** buttons.
   Transfer asks which destination store (excluding the current one) and
   moves the item there — still in stock, just relocated.
4. Any typed message (not a button tap) brings the menu back up.

## 5. Rich menu (the "New Item / Check Stock / Sold / Transfer" buttons)

```bash
# put a 2500x843px PNG at scripts/rich-menu.png first
LINE_CHANNEL_ACCESS_TOKEN=xxx NEXT_PUBLIC_LIFF_ID=xxx npm run setup-rich-menu
```

Re-run this any time you change button positions — LINE requires a new
`richMenuId` per layout, menus aren't editable in place.

## 6. Deploy

Deployed via Netlify (connected to your GitHub repo, auto-detects Next.js
through `netlify.toml` / `@netlify/plugin-nextjs`). After deploying:

- Update the LIFF Endpoint URL (on the LINE Login channel's LIFF tab) to the
  real production URL.
- Update the Messaging API Webhook URL to `https://<prod-domain>/api/webhook`.
- Set `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `NEXT_PUBLIC_LIFF_ID`,
  `POCKETBASE_URL`, `POCKETBASE_ADMIN_EMAIL`, `POCKETBASE_ADMIN_PASSWORD`, and
  `OWNER_LINE_USER_IDS` as Netlify environment variables. Your PocketBase
  instance needs to be reachable from the public internet (not `localhost`)
  once deployed — same as when you were pointing at it via ngrok locally, but
  now permanently, so a self-hosted VPS or PocketHost.io URL rather than a
  tunnel.

## Where things live

```
app/api/webhook/route.ts     bot backend — receives LINE events, drives the menu/inventory/sell/transfer flows
app/api/inventory/route.ts   LIFF form posts here; pushes confirmation card
app/api/push-report/route.ts weekly owner summary, trigger via cron
app/register/page.tsx        the LIFF form itself
lib/line.ts                  Messaging API client + signature verification
lib/liff-client.ts           client-side LIFF init / profile hook
lib/pocketbase.ts            PocketBase client + superuser auth
lib/db.ts                    data access (listItems, createItem, sellItem, transferItem, etc.)
lib/messages.ts              LINE message builders — menu, store quick-reply, item carousel
lib/schema.ts                shared Zod schema (form + API validate the same shape)
scripts/setup-rich-menu.mjs  one-time rich menu creation/upload
```
