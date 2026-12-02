import 'server-only';
import { escapeHtml } from '@/emails/templates';
import { getStock } from '@/lib/stock';
import { sendTelegram } from '@/lib/telegram';
import { BOT_TAG, getDisplayName, sendMessages } from './graph';
import { isPaused, pause, resume } from './handoff';
import {
  intentFromPayload,
  intentFromText,
  RESUME,
  replyFor,
  resumeReply,
  type Intent,
  type OutMessage,
} from './replies';

/** One item of `entry[].messaging[]` in a Messenger webhook call (only the fields the bot reads). */
export interface MessagingEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  message?: {
    text?: string;
    is_echo?: boolean;
    metadata?: string;
    quick_reply?: { payload?: string };
    attachments?: { type?: string; payload?: { sticker_id?: number } }[];
  };
  postback?: { payload?: string };
}

export interface WebhookBody {
  object?: string;
  entry?: { messaging?: MessagingEvent[] }[];
}

const INBOX_URL = 'https://business.facebook.com/latest/inbox/all';

async function alertOwner(psid: string, reason: string, text?: string): Promise<void> {
  const name = (await getDisplayName(psid)) ?? 'Нэргүй хэрэглэгч';
  const lines = [`💬 <b>Messenger</b>: ${escapeHtml(name)} ${reason}`];
  if (text) lines.push('', `“${escapeHtml(text.slice(0, 500))}”`);
  lines.push('', 'Бот 24 цаг чимээгүй байна. Page inbox-оос хариулна уу.');
  await sendTelegram(lines.join('\n'), { text: 'Inbox нээх', url: INBOX_URL });
}

/** Handles one webhook event. Never throws. */
export async function handleEvent(event: MessagingEvent): Promise<void> {
  try {
    const msg = event.message;

    // A message the Page sent. If the bot didn't send it, the owner is replying by hand: keep the bot quiet.
    if (msg?.is_echo) {
      const psid = event.recipient?.id;
      if (psid && msg.metadata !== BOT_TAG) await pause(psid);
      return;
    }

    const psid = event.sender?.id;
    if (!psid || (!msg && !event.postback)) return;

    const payload = msg?.quick_reply?.payload ?? event.postback?.payload;
    const text = msg?.text?.trim();

    if (payload === RESUME) {
      await resume(psid);
      return sendMessages(psid, resumeReply());
    }

    if (await isPaused(psid)) {
      // Typed messages go to the human. Tapping a button or menu item means they want the bot back.
      if (!payload) return;
      await resume(psid);
    }

    // A photo or file (often a payment screenshot) needs a person to look at it.
    const files = msg?.attachments?.filter((a) => a.type !== 'fallback' && !a.payload?.sticker_id) ?? [];
    if (!payload && !text && files.length > 0) {
      await pause(psid);
      await alertOwner(psid, 'зураг/файл илгээлээ (төлбөрийн баримт байж магадгүй).');
      return sendMessages(psid, [
        {
          kind: 'text',
          text: '📎 Хүлээн авлаа, баярлалаа! Манай ажилтан шалгаад удахгүй хариулна.',
          quickReplies: [{ title: '🤖 Бот руу буцах', payload: RESUME }],
        },
      ]);
    }

    const intent: Intent = intentFromPayload(payload) ?? (text ? intentFromText(text) : 'thanks');

    if (intent === 'human') {
      await pause(psid);
      await alertOwner(psid, 'хүнтэй ярих хүсэлт гаргалаа.', text);
    }

    const reply: OutMessage[] = replyFor(intent, { stock: intent === 'order' ? await getStock() : null });
    await sendMessages(psid, reply);
  } catch (err) {
    console.error('[messenger] event failed:', err);
  }
}
