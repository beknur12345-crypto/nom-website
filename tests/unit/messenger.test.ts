import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { intentFromPayload, intentFromText, MENU, replyFor, INTENTS } =
  await import('@/lib/messenger/replies');
const { isValidSignature, toSendApi, BOT_TAG } = await import('@/lib/messenger/graph');

/** The first message the bot sends for an intent. */
const first = (...args: Parameters<typeof replyFor>) => {
  const [msg] = replyFor(...args);
  if (!msg) throw new Error('no reply');
  return msg;
};

describe('intentFromText', () => {
  it.each([
    ['Сайн байна уу', 'menu'],
    ['sain uu', 'menu'],
    ['Номын үнэ хэд вэ?', 'price'],
    ['une hed ve', 'price'],
    ['Ном авах үнэ хэд вэ', 'price'],
    ['Захиалга өгмөөр байна', 'order'],
    ['nom avmaar bn', 'order'],
    ['Дансны дугаараа явуулаач', 'payment'],
    ['dans', 'payment'],
    ['Хөдөө орон нутагт хүргэлт байгаа юу', 'delivery'],
    ['hurgelt bga uu', 'delivery'],
    ['Зохиогч нь хэн бэ', 'author'],
    ['Номын тухай дэлгэрэнгүй', 'book'],
    ['Хүнтэй ярьмаар байна', 'human'],
    ['PDF хувилбар байна уу', 'piracy'],
    ['Баярлалаа', 'thanks'],
    ['асдфгх', 'unknown'],
  ] as const)('%s → %s', (text, intent) => {
    expect(intentFromText(text)).toBe(intent);
  });

  it('matches word starts only, so "хүнтэй" inside another word does not trigger', () => {
    expect(intentFromText('ачаалалтай')).toBe('unknown');
  });
});

describe('intentFromPayload', () => {
  it('maps button payloads and Get Started', () => {
    expect(intentFromPayload('GET_STARTED')).toBe('menu');
    expect(intentFromPayload('price')).toBe('price');
    expect(intentFromPayload('nonsense')).toBeNull();
    expect(intentFromPayload(undefined)).toBeNull();
  });
});

describe('replyFor', () => {
  it('has an answer for every intent', () => {
    for (const intent of INTENTS) expect(replyFor(intent).length).toBeGreaterThan(0);
  });

  it('quotes the real price and bank details from site content', () => {
    expect(first('price').text).toContain('₮550,000');
    expect(first('price').text).toContain('₮500,000');
    expect(first('payment').text).toContain('5134352807');
  });

  it('shows stock when it is tracked', () => {
    expect(first('order', { stock: 42 }).text).toContain('42 ширхэг');
    expect(first('order', { stock: 0 }).text).toContain('дууссан');
    expect(first('order', { stock: null }).text).not.toContain('ширхэг үлдсэн');
  });

  it('keeps quick reply titles within Messenger’s 20 character limit', () => {
    for (const q of MENU) expect([...q.title].length).toBeLessThanOrEqual(20);
  });
});

describe('Send API conversion', () => {
  it('tags every bot message so its echo is recognised', () => {
    const out = toSendApi(first('order'));
    expect(out.metadata).toBe(BOT_TAG);
    expect(out).toHaveProperty('attachment.payload.template_type', 'button');
    expect(out).toHaveProperty('quick_replies');
  });
});

describe('isValidSignature', () => {
  const body = '{"object":"page"}';
  const sign = (s: string) => `sha256=${createHmac('sha256', s).update(body).digest('hex')}`;

  it('accepts Facebook’s signature and rejects anything else', () => {
    expect(isValidSignature(body, sign('secret'), 'secret')).toBe(true);
    expect(isValidSignature(body, sign('other'), 'secret')).toBe(false);
    expect(isValidSignature(body, null, 'secret')).toBe(false);
    expect(isValidSignature(body, 'sha256=zz', 'secret')).toBe(false);
  });
});

describe('payment reply', () => {
  it('links to the website order form', () => {
    const msg = first('payment');
    expect(msg.kind).toBe('buttons');
    expect(msg.text).toContain('/#order');
    expect(msg.text.length).toBeLessThanOrEqual(640);
    if (msg.kind === 'buttons') expect(msg.buttons[0]?.url).toMatch(/\/#order$/);
  });
});
