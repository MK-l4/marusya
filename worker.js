// Репозиторий должен быть ПРИВАТНЫМ: здесь лежит токен
const TOKEN = "9059174658:AAG9OGbJdZZKgEY1V3L9daGFursZZsRHNMI";
const CHANNEL = "@marusayvpn";
const CHANNEL_URL = "https://t.me/marusayvpn";

const LINKS = {
  happ: "happ://crypt/OGXpbVPuTgbqyxBDzFDz4BPVQNq8KYcm+h/BHVVcSrqIHpw0NgfhFZvnA2vfXidVh8gUfSfqmPNCZVi0BZFfum3soa2agmpbWnQx4gop7fW82nVXbjyasel0lWi3MBr0tvNbiGG9MlNW+5WElbcHDsMix/+AzjRZO+XcQbj3uyQ=",
  incy: "incy://crypt1/fatD6ZEOofvtUDWv4yN_CqQ23VM6kkjDqNi688UKtFoC16r97U2__T62iJ2i-_Tl89MxBzALG1O8cy9vn1rbbxkj-qNmCuKxJg0RTXY",
};
const AMNEZIA = "vpn://AAABd3jaJY9Nj4IwEIbv8yu4a2BaoEATDxtXrRhcdtX9iNkD0uKSIBjAz19v62YO75NpJzPPdl73qi2yXP1C2pbnrFcLdbNG1ny2DIu2EF_7d1o7jOZyPTiqIr3Es3FTp0k0-Ll_FMl9IroRvEjZqq7TYySgNmE22nRoUYaMewEiJwR5yHLknt7EWUYD7rp-wGXkMnhdrsyg_ayhBtRFIFlvTJuGCHGuiboQH8paE2OhxuxqnhE9EMQQCGp-gXB1uCA8HR7ANlWq1W6nXVXm_2q7w_fbeDAl0-skmUbyVi6o8B2y2vR3gfHps_HJH72kxf7WaLWqai5KzlNjh8_b0MGhxbmDMKnlsSnr3uxnWtyPbBLpxJB7PiKkqu3Krld1v1DqmFXlWZkbfXgAqbJkdg";

async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

async function secret() {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(TOKEN));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}

const btn = (text, data) => [{ text, callback_data: data }];

const send = (chat_id, text, rows) =>
  tg("sendMessage", {
    chat_id, text, parse_mode: "HTML",
    reply_markup: rows ? { inline_keyboard: rows } : undefined,
  });

async function subscribed(user_id) {
  const r = await tg("getChatMember", { chat_id: CHANNEL, user_id });
  if (!r.ok) { console.log(r.description); return false; }
  const m = r.result;
  return ["creator", "administrator", "member"].includes(m.status) ||
    (m.status === "restricted" && m.is_member);
}

const askSubscribe = chat =>
  send(chat, "Привет! Чтобы активировать бота, подпишись на канал.", [
    [{ text: "📢 Подписаться", url: CHANNEL_URL }],
    btn("✅ Я подписался", "menu"),
  ]);

const menu = chat =>
  send(chat, "Главное меню:", [
    btn("🚀 Подключиться", "connect"),
    btn("💳 Тарифы", "tariffs"),
    btn("📣 Реклама других VPN", "ads"),
    btn("🛡 Amnezia сервер", "amnezia"),
  ]);

const back = btn("⬅️ В меню", "menu");

async function handle(chat, user, action) {
  if (!(await subscribed(user))) return askSubscribe(chat);

  if (action === "connect")
    return send(chat, "Выбери тариф:", [
      btn("🆓 Бесплатный (доступен)", "free"),
      btn("⭐ Платный (разрабатывается)", "paid"),
      back,
    ]);
  if (action === "tariffs")
    return send(chat, "Тарифы:\n🆓 Бесплатный — доступен\n⭐ Платный — разрабатывается", [back]);
  if (action === "paid")
    return send(chat, "Платный тариф пока разрабатывается.", [back]);
  if (action === "free")
    return send(chat, "Выбери клиент:", [btn("Happ", "happ"), btn("Incy", "incy"), back]);
  if (Object.hasOwn(LINKS, action))
    return send(chat, `Нажми на ссылку, чтобы скопировать, и добавь в приложение:\n\n<code>${LINKS[action]}</code>`, [back]);
  if (action === "ads")
    return send(chat, "Другие VPN:", [
      [{ text: "song69vpn", url: "https://t.me/song69vpn" }],
      [{ text: "@sipivpnbot", url: "https://t.me/sipivpnbot" }],
      [{ text: "@RadiantVPNbot", url: "https://t.me/RadiantVPNbot" }],
      back,
    ]);
  if (action === "amnezia")
    return send(chat, `Ключ для AmneziaVPN (нажми, чтобы скопировать):\n\n<code>${AMNEZIA}</code>`, [back]);
  return menu(chat);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/setup") {
      const hook = await tg("setWebhook", {
        url: `${url.origin}/webhook`,
        secret_token: await secret(),
        allowed_updates: ["message", "callback_query"],
      });
      await tg("setMyCommands", {
        commands: [
          { command: "start", description: "Запустить бота" },
          { command: "menu", description: "Меню" },
        ],
      });
      return Response.json(hook);
    }

    if (url.pathname !== "/webhook" || request.method !== "POST")
      return new Response("OK");
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== await secret())
      return new Response("Forbidden", { status: 403 });

    const u = await request.json();
    if (u.callback_query) {
      const q = u.callback_query;
      await tg("answerCallbackQuery", { callback_query_id: q.id });
      if (q.message) await handle(q.message.chat.id, q.from.id, q.data);
    } else if (u.message?.chat.type === "private") {
      const cmd = (u.message.text || "").split(/[ @]/)[0];
      if (cmd === "/start" || cmd === "/menu")
        await handle(u.message.chat.id, u.message.from.id, "menu");
    }
    return new Response("OK");
  },
};
