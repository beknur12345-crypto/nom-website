import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import type { OutMessage } from './replies';

export const GRAPH = 'https://graph.facebook.com/v24.0';

/** Echoes of messages the bot sent carry this tag, so a reply typed by a person in the Page inbox can be told apart. */
export const BOT_TAG = 'bot';

export const isMessengerConfigured = () =>
  Boolean(env.MESSENGER_PAGE_ACCESS_TOKEN && env.MESSENGER_APP_SECRET && env.MESSENGER_VERIFY_TOKEN);

/** Checks the X-Hub-Signature-256 header Facebook signs every webhook call with. */
export function isValidSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest();
  const given = Buffer.from(header.slice(7), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Converts one bot message to the Send API's `message` object. */
export function toSendApi(msg: OutMessage): Record<string, unknown> {
  const quick_replies = msg.quickReplies?.map((q) => ({
    content_type: 'text',
    title: q.title,
    payload: q.payload,
  }));
  const base =
    msg.kind === 'text'
      ? { text: msg.text }
      : {
          attachment: {
            type: 'template',
            payload: {
              template_type: 'button',
              // Button templates allow 640 characters of text.
              text: msg.text.length > 640 ? `${msg.text.slice(0, 637)}…` : msg.text,
              buttons: msg.buttons.map((b) => ({ type: 'web_url', title: b.title, url: b.url })),
            },
          },
        };
  return { ...base, ...(quick_replies?.length && { quick_replies }), metadata: BOT_TAG };
}

async function graphPost(path: string, body: unknown): Promise<void> {
  const res = await fetch(
    `${GRAPH}${path}?access_token=${encodeURIComponent(env.MESSENGER_PAGE_ACCESS_TOKEN!)}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
}

/** Sends messages to one person, in order. Never throws. */
export async function sendMessages(psid: string, messages: OutMessage[]): Promise<void> {
  try {
    await graphPost('/me/messages', { recipient: { id: psid }, sender_action: 'mark_seen' }).catch(() => {});
    for (const msg of messages) {
      await graphPost('/me/messages', {
        recipient: { id: psid },
        messaging_type: 'RESPONSE',
        message: toSendApi(msg),
      });
    }
  } catch (err) {
    console.error('[messenger] send failed:', err);
  }
}

/** The person's display name, for the owner's Telegram alert. Null when Facebook won't share it. */
export async function getDisplayName(psid: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${GRAPH}/${encodeURIComponent(psid)}?fields=first_name,last_name&access_token=${encodeURIComponent(env.MESSENGER_PAGE_ACCESS_TOKEN!)}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;
    const p = (await res.json()) as { first_name?: string; last_name?: string };
    return [p.first_name, p.last_name].filter(Boolean).join(' ') || null;
  } catch {
    return null;
  }
}
