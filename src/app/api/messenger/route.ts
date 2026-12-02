import { after } from 'next/server';
import { env } from '@/lib/env';
import { isMessengerConfigured, isValidSignature } from '@/lib/messenger/graph';
import { handleEvent, type WebhookBody } from '@/lib/messenger/handle';

/**
 * Webhook for the book's Facebook Page Messenger bot.
 * GET: Facebook checks the verify token once when the webhook is added.
 * POST: every message, button tap and Page reply. Answers 200 at once and
 * replies to the person afterwards, so Facebook never times out and retries.
 */

const notFound = () => new Response('Not found', { status: 404 });

export function GET(request: Request): Response {
  if (!isMessengerConfigured()) return notFound();
  const q = new URL(request.url).searchParams;
  if (q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === env.MESSENGER_VERIFY_TOKEN) {
    return new Response(q.get('hub.challenge') ?? '', { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

export async function POST(request: Request): Promise<Response> {
  if (!isMessengerConfigured()) return notFound();
  const raw = await request.text();
  if (!isValidSignature(raw, request.headers.get('x-hub-signature-256'), env.MESSENGER_APP_SECRET!)) {
    return new Response('Bad signature', { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (body.object !== 'page') return notFound();

  const events = (body.entry ?? []).flatMap((e) => e.messaging ?? []);
  after(async () => {
    // One person's messages are handled in order; Facebook batches at most a few per call.
    for (const event of events) await handleEvent(event);
  });
  return new Response('EVENT_RECEIVED', { status: 200 });
}
