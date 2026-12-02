import { site } from '@/content/site';
import { formatMNT } from '@/lib/money';

/**
 * The Messenger bot's brain: turns what a person typed or tapped into an
 * intent, and an intent into the messages to send back. Pure functions, no
 * network, so every answer is unit-tested. All facts come from
 * `src/content/site.ts`, so the bot and the website never disagree.
 */

export const INTENTS = [
  'menu',
  'price',
  'order',
  'payment',
  'delivery',
  'book',
  'author',
  'piracy',
  'human',
  'thanks',
  'unknown',
] as const;
export type Intent = (typeof INTENTS)[number];

/** Payload of the "back to the bot" button shown while a person talks to a human. */
export const RESUME = 'resume';

export interface QuickReply {
  title: string;
  payload: string;
}

export type OutMessage =
  | { kind: 'text'; text: string; quickReplies?: QuickReply[] }
  | { kind: 'buttons'; text: string; buttons: { title: string; url: string }[]; quickReplies?: QuickReply[] };

export interface ReplyContext {
  /** Books left, or null when stock is not tracked. */
  stock: number | null;
}

/** Quick reply titles must be 20 characters or fewer. */
export const MENU: QuickReply[] = [
  { title: '💰 Үнэ', payload: 'price' },
  { title: '📦 Захиалах', payload: 'order' },
  { title: '💳 Төлбөр', payload: 'payment' },
  { title: '🚚 Хүргэлт', payload: 'delivery' },
  { title: '📖 Номын тухай', payload: 'book' },
  { title: '✍️ Зохиогч', payload: 'author' },
  { title: '🙋 Хүнтэй ярих', payload: 'human' },
];

const isIntent = (v: string): v is Intent => (INTENTS as readonly string[]).includes(v);

/** Payloads from quick replies, postbacks, the Get Started button and the persistent menu. */
export function intentFromPayload(payload: string | undefined): Intent | null {
  if (!payload) return null;
  if (payload === 'GET_STARTED') return 'menu';
  return isIntent(payload) ? payload : null;
}

/**
 * Keyword rules, checked in order (the first match wins). People write both in
 * Cyrillic and in Latin transliteration ("une hed ve", "hurgelt"), so each rule
 * covers both. Matching is on word starts, which also catches suffixes
 * ("үнийг", "хүргэлтээр").
 */
const RULES: { intent: Intent; words: string[] }[] = [
  {
    intent: 'human',
    words: [
      'хүнтэй',
      'оператор',
      'админ',
      'ажилтан',
      'залгаарай',
      'утсаар',
      'humuuntei',
      'huntei',
      'operator',
      'admin',
      'human',
    ],
  },
  { intent: 'piracy', words: ['хуулбар', 'хувил', 'хууль бус', 'pdf', 'huulbar', 'huvil'] },
  {
    intent: 'payment',
    words: [
      'данс',
      'төлбөр',
      'төлөх',
      'шилжүүл',
      'урьдчилгаа',
      'qpay',
      'хаан банк',
      'dans',
      'tulbur',
      'tolbor',
      'tuluh',
      'tolox',
      'shiljuul',
      'uridchilgaa',
      'payment',
    ],
  },
  {
    intent: 'delivery',
    words: [
      'хүргэлт',
      'хүргэ',
      'хөдөө',
      'аймаг',
      'орон нутаг',
      'шуудан',
      'hurgelt',
      'hurge',
      'khurgelt',
      'hudoo',
      'aimag',
      'delivery',
    ],
  },
  {
    intent: 'price',
    words: [
      'үнэ',
      'хэд вэ',
      'хэдээр',
      'хичнээн',
      'төгрөг',
      'une',
      'hed ve',
      'hedeer',
      'hichneen',
      'price',
      'unee',
    ],
  },
  {
    intent: 'order',
    words: [
      'захиал',
      'авъя',
      'авмаар',
      'авах',
      'худалдаж',
      'хаанаас',
      'дэлгүүр',
      'үлдсэн',
      'zahial',
      'zakhial',
      'avya',
      'avmaar',
      'avah',
      'delguur',
      'order',
      'buy',
    ],
  },
  {
    intent: 'author',
    words: [
      'зохиогч',
      'зохиолч',
      'батсайхан',
      'бичсэн',
      'zohiogch',
      'zohiolch',
      'batsaikhan',
      'batsaihan',
      'author',
    ],
  },
  {
    intent: 'book',
    words: [
      'номын тухай',
      'агуулга',
      'юуны тухай',
      'клаузевиц',
      'дайтахуй',
      'хэнд зориу',
      'nomiin tuhai',
      'aguulga',
      'clausewitz',
      'about',
    ],
  },
  {
    intent: 'thanks',
    words: ['баярлалаа', 'гоё', 'ойлголоо', 'за за', 'bayarlalaa', 'bayarla', 'thanks', 'thank you', 'ok'],
  },
  {
    intent: 'menu',
    words: [
      'сайн уу',
      'сайн байна',
      'сн уу',
      'юу байна',
      'мэнд',
      'цэс',
      'эхлэх',
      'бот',
      'sain uu',
      'sn uu',
      'sainuu',
      'hi',
      'hello',
      'menu',
      'start',
    ],
  },
];

/** Lower-cases, folds ё→е, and keeps only letters, digits and single spaces (padded, for word-start matching). */
export function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

export function intentFromText(text: string): Intent {
  const t = normalize(text);
  if (t.trim() === '') return 'menu';
  for (const rule of RULES) {
    if (rule.words.some((w) => t.includes(` ${w}`))) return rule.intent;
  }
  return 'unknown';
}

const orderUrl = () => `${site.url}/#order`;

function priceLine(): string {
  const { unitPrice, bulk, delivery } = site.pricing;
  const lines = [`📘 Нэг ном: ${formatMNT(unitPrice)}`];
  if (bulk) lines.push(`📚 ${bulk.minQty - 1}-аас дээш ном авбал ${formatMNT(bulk.unitPrice)}`);
  lines.push(delivery === 0 ? '🚚 Хүргэлт үнэгүй' : `🚚 Хүргэлт: ${formatMNT(delivery)}`);
  return lines.join('\n');
}

function bankLines(): string {
  const { bank } = site.payment;
  return [
    `🏦 ${bank.bank}`,
    `Данс: ${bank.account}`,
    `Хүлээн авагч: ${bank.holder}`,
    `Гүйлгээний утга: ${bank.reference}`,
  ].join('\n');
}

const depositLine = () =>
  `Захиалга баталгаажуулахдаа нийт үнийн ${site.pricing.depositPercent}%-ийг дансаар урьдчилж төлөөд, үлдсэнийг ном хүлээн авахдаа төлнө.`;

const human = (text: string): OutMessage => ({
  kind: 'text',
  text,
  quickReplies: [{ title: '🤖 Бот руу буцах', payload: RESUME }],
});

/** The messages the bot sends for an intent. */
export function replyFor(intent: Intent, ctx: ReplyContext = { stock: null }): OutMessage[] {
  const menu = MENU.filter((q) => q.payload !== intent);
  switch (intent) {
    case 'menu':
      return [
        {
          kind: 'text',
          text: `Сайн байна уу! 👋 “${site.title}” номын албан ёсны хуудсанд тавтай морил.\n\n${site.tagline}.\n\nДоорх товчнуудаас сонгоно уу 👇`,
          quickReplies: MENU,
        },
      ];
    case 'price':
      return [{ kind: 'text', text: `${priceLine()}\n\n${depositLine()}`, quickReplies: menu }];
    case 'order': {
      const left =
        ctx.stock === null
          ? ''
          : ctx.stock > 0
            ? `\n\n📦 Одоогоор ${ctx.stock} ширхэг үлдсэн байна.`
            : '\n\n⚠️ Одоогоор ном дууссан байна.';
      return [
        {
          kind: 'buttons',
          text: `Захиалгыг манай вэбсайтаар 1 минутад өгөх боломжтой.\n\n${site.printRunNote}${left}`,
          buttons: [{ title: '📦 Захиалга өгөх', url: orderUrl() }],
          quickReplies: menu,
        },
      ];
    }
    case 'payment':
      return [
        {
          kind: 'buttons',
          text: `💳 Төлбөрийг зөвхөн дансаар хүлээн авна.\n\n${depositLine()}\n\n${bankLines()}\n\n🌐 Захиалга: ${orderUrl()}`,
          buttons: [{ title: '🌐 Вэбсайт руу орох', url: orderUrl() }],
          quickReplies: menu,
        },
      ];
    case 'delivery':
      return [
        {
          kind: 'text',
          text: `${site.pricing.delivery === 0 ? '🚚 Хүргэлт үнэгүй.' : `🚚 Хүргэлт: ${formatMNT(site.pricing.delivery)}.`} Ном номын дэлгүүрт зарагдахгүй, зөвхөн урьдчилсан захиалгаар хүргэлтээр очно.\n\nХүргэлтийн хаягаа захиалга өгөхдөө бичнэ. Тодорхой асуулт байвал “Хүнтэй ярих” товчийг дарна уу.`,
          quickReplies: menu,
        },
      ];
    case 'book':
      return [
        {
          kind: 'buttons',
          text: `📖 “${site.title}” — ${site.description}\n\n${site.book.thesis}\n\n${site.audience.answer}`,
          buttons: [{ title: 'Дэлгэрэнгүй унших', url: `${site.url}/#book` }],
          quickReplies: menu,
        },
      ];
    case 'author':
      return [
        {
          kind: 'buttons',
          text: `✍️ ${site.authorBio.find((p) => p.lang === 'mn')?.text ?? site.author}`,
          buttons: [{ title: 'Зохиогчийн тухай', url: `${site.url}/#author` }],
          quickReplies: menu,
        },
      ];
    case 'piracy':
      return [
        {
          kind: 'text',
          text: `⚖️ ${site.piracyReward}\n\nМэдээллээ энд бичих эсвэл “Хүнтэй ярих” товчийг дарна уу.`,
          quickReplies: menu,
        },
      ];
    case 'human':
      return [
        human(
          '🙋 Таны хүсэлтийг хүлээн авлаа. Манай ажилтан удахгүй энд хариулна.\n\nАсуултаа дэлгэрэнгүй бичээд үлдээгээрэй. Ботоор үргэлжлүүлэх бол доорх товчийг дарна уу.',
        ),
      ];
    case 'thanks':
      return [
        { kind: 'text', text: 'Баярлалаа! 🙏 Өөр асуулт байвал доороос сонгоорой.', quickReplies: MENU },
      ];
    case 'unknown':
      return [
        {
          kind: 'text',
          text: 'Уучлаарай, асуултыг тань ойлгосонгүй 🙏 Доорх сэдвүүдээс сонгох, эсвэл “Хүнтэй ярих” товчийг дарж манай ажилтантай холбогдоорой.',
          quickReplies: MENU,
        },
      ];
  }
}

/** Shown when a person taps "back to the bot". */
export const resumeReply = (): OutMessage[] => [
  { kind: 'text', text: '🤖 Бот дахин идэвхжлээ. Юу сонирхож байна вэ?', quickReplies: MENU },
];
