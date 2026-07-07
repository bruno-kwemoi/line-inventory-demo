import PocketBase from 'pocketbase';

/**
 * One client instance, reused across requests. Authenticates as a
 * superuser (if credentials are set) so it can read/write regardless of
 * collection API rules — recommended for a backend-only integration like
 * this webhook, since staff never call PocketBase directly themselves.
 *
 * If you'd rather not use a superuser account, leave POCKETBASE_ADMIN_EMAIL/
 * PASSWORD unset and instead open up the "items" collection's API rules
 * (List/View/Create/Update) in the PocketBase dashboard — but then anyone
 * with the collection URL could read/write it, so the superuser route is
 * the safer default for an internal tool.
 */
let client: PocketBase | null = null;
let authPromise: Promise<void> | null = null;

export async function getPocketBase(): Promise<PocketBase> {
  if (!client) {
    const url = process.env.POCKETBASE_URL;
    if (!url) throw new Error('POCKETBASE_URL is not set');
    client = new PocketBase(url);
    client.autoCancellation(false);
  }

  const email = process.env.POCKETBASE_ADMIN_EMAIL;
  const password = process.env.POCKETBASE_ADMIN_PASSWORD;

  if (email && password && !client.authStore.isValid) {
    if (!authPromise) {
      authPromise = client
        .collection('_superusers')
        .authWithPassword(email, password)
        .then(() => undefined);
    }
    await authPromise;
    authPromise = null;
  }

  return client;
}
