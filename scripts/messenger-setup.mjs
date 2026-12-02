// One-time setup of the Page's Messenger profile: the greeting shown before
// the first message, the Get Started button, the conversation starters and the
// persistent ☰ menu. Run again after changing anything here.
//
//   npm run messenger:setup
//
// Reads MESSENGER_PAGE_ACCESS_TOKEN from the environment (or .env.local).
// The payloads must match the intents in src/lib/messenger/replies.ts.

const token = process.env.MESSENGER_PAGE_ACCESS_TOKEN;
if (!token) {
  console.error('MESSENGER_PAGE_ACCESS_TOKEN is not set (add it to .env.local).');
  process.exit(1);
}
const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://ulsturiintulaan.com';

const profile = {
  get_started: { payload: 'GET_STARTED' },
  greeting: [
    {
      locale: 'default',
      text: 'Сайн байна уу, {{user_first_name}}! “Улс төрийн тулаан” номын албан ёсны хуудас. Үнэ, захиалга, хүргэлтийн талаар асуугаарай.',
    },
  ],
  ice_breakers: [
    {
      locale: 'default',
      call_to_actions: [
        { question: 'Номын үнэ хэд вэ?', payload: 'price' },
        { question: 'Яаж захиалах вэ?', payload: 'order' },
        { question: 'Дансны мэдээлэл', payload: 'payment' },
        { question: 'Ажилтантай ярих', payload: 'human' },
      ],
    },
  ],
  persistent_menu: [
    {
      locale: 'default',
      composer_input_disabled: false,
      call_to_actions: [
        { type: 'postback', title: '💰 Үнэ', payload: 'price' },
        { type: 'web_url', title: '📦 Захиалга өгөх', url: `${site}/#order` },
        { type: 'postback', title: '💳 Төлбөр, данс', payload: 'payment' },
        { type: 'postback', title: '🚚 Хүргэлт', payload: 'delivery' },
        { type: 'postback', title: '🙋 Хүнтэй ярих', payload: 'human' },
        { type: 'postback', title: '🤖 Бот цэс', payload: 'menu' },
      ],
    },
  ],
};

const res = await fetch(
  `https://graph.facebook.com/v24.0/me/messenger_profile?access_token=${encodeURIComponent(token)}`,
  {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(profile),
  },
);
const out = await res.text();
if (!res.ok) {
  console.error(`Failed (${res.status}): ${out}`);
  process.exit(1);
}
console.log('Messenger profile updated:', out);
