'use strict';

/* ==========================================================================
   1. CONFIG — все настройки магазина в одном месте.
   Меняйте значения здесь, остальной код трогать не нужно.
   ========================================================================== */
const CONFIG = {
  // Название магазина (выводится в шапке, футере, сообщении WhatsApp)
  SHOP_NAME: 'Beauty Showroom',

  // Номер WhatsApp в международном формате БЕЗ знака "+"
  WHATSAPP_PHONE: '996501911999',

  // Валюта
  CURRENCY: 'сом',

  // Адреса точек самовывоза / магазинов
  ADDRESSES: [
    'г. Бишкек, ТЦ «Вефа Центр», 2 этаж, бутик 214',
    'г. Бишкек, ЦУМ «Айчурек», 3 этаж, отдел 31',
    'г. Бишкек, мкр. Асанбай, 12/1 (шоурум)',
  ],

  // Публичная ссылка на Google Таблицу в формате CSV:
  // Файл → Поделиться → Опубликовать в интернете → лист → «CSV» → скопировать ссылку
  // (вида https://docs.google.com/spreadsheets/d/e/.../pub?gid=0&single=true&output=csv)
  // Если оставить пустым — витрина покажет демо-товары.
  GOOGLE_SHEET_CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSPLnAk0DpLiU_eLIcJOELw-mjNBWc6s2R3-yNzlJ5pw35aTPBrRVa5IvhdhF4a2EGcblKjKqXn7Mrh/pub?gid=229814936&single=true&output=csv',

  // Дополнительно (необязательно)
  WORK_HOURS: 'Ежедневно 10:00–21:00',
  PAGE_SIZE: 20,
};

/* ==========================================================================
   2. Справочники: категории, подкатегории, сортировки
   ========================================================================== */
const CATEGORIES = [
  'Для ванны',
  'Для волос',
  'Для лица',
  'Для рук и ногтей',
  'Для тела',
  'Подарочные наборы',
  'Для мужчин',
  'Разное',
  'SPF++',
  'Для детей',
  'Для ног',
  'Декоративная косметика',
  'Парфюм и ароматы для дома',
];

const SUBCATEGORIES = {
  'Для ванны': [
    'Бурлящие шарики и пластилин',
    'Морская соль и пена для ванны',
  ],
  'Для лица': [
    'Уход за кожей вокруг глаз',
    'Сыворотки для лица',
    'Кремы и масло для лица и шеи',
    'Маски для лица и шеи',
    'Этап очищения',
    'Снятие макияжа',
    'Бальзамы, скрабы и маски для губ',
    'Этап тонизирования',
  ],
};

const SORTS = [
  ['default', 'По умолчанию'],
  ['cheap', 'Сначала дешевле'],
  ['expensive', 'Сначала дороже'],
  ['sale', 'Со скидкой'],
];

const STORAGE_KEYS = {
  USERS: 'bs_users',
  SESSION: 'bs_session',
  CART: 'bs_cart',
  ORDERS: 'bs_orders',
  CHECKOUT: 'bs_checkout_draft',
};

/* ==========================================================================
   3. Утилиты
   ========================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);

const numberFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const money = (n) => `${numberFmt.format(Number(n) || 0)} ${CONFIG.CURRENCY}`;
const moneyPlain = (n) => money(n).replace(/[  ]/g, ' ');

const norm = (s) => String(s == null ? '' : s).trim().toLowerCase().replace(/ё/g, 'е');

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

function discountPercent(p) {
  return p && p.oldPrice > p.price && p.price > 0 ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
}

function phoneDisplay(raw = CONFIG.WHATSAPP_PHONE) {
  const d = String(raw).replace(/\D/g, '');
  if (d.length === 12) return `+${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  if (d.length === 11) return `+${d.slice(0, 1)} ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
  return `+${d}`;
}

function randomId(bytes = 8) {
  const arr = new Uint8Array(bytes);
  (window.crypto || window.msCrypto).getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return iso;
  }
}

const normalizeEmail = (e) => String(e || '').trim().toLowerCase();
const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/* Безопасная обёртка над localStorage */
const storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('localStorage недоступен:', e);
      return false;
    }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  },
};

/* ==========================================================================
   4. SHA-256 (Web Crypto API + запасной вариант на чистом JS)
   ========================================================================== */
const SHA256 = (() => {
  const isPrime = (n) => {
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  };
  const K = [];
  const H0 = [];
  for (let n = 2; K.length < 64; n++) {
    if (!isPrime(n)) continue;
    if (H0.length < 8) H0.push(((Math.sqrt(n) % 1) * 0x100000000) >>> 0);
    K.push(((Math.cbrt(n) % 1) * 0x100000000) >>> 0);
  }
  const ror = (x, n) => (x >>> n) | (x << (32 - n));

  function hashBytes(bytes) {
    const len = bytes.length;
    const total = (((len + 9) + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    const bitLen = len * 8;
    dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
    dv.setUint32(total - 4, bitLen >>> 0);

    const H = H0.slice();
    const W = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let t = 0; t < 16; t++) W[t] = dv.getUint32(off + t * 4);
      for (let t = 16; t < 64; t++) {
        const x = W[t - 15];
        const y = W[t - 2];
        const s0 = ror(x, 7) ^ ror(x, 18) ^ (x >>> 3);
        const s1 = ror(y, 17) ^ ror(y, 19) ^ (y >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
        const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
        const mj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + mj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  async function hex(text) {
    const bytes = new TextEncoder().encode(text);
    if (window.crypto && window.crypto.subtle && window.isSecureContext !== false) {
      try {
        const digest = await window.crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      } catch (e) { /* fallback ниже */ }
    }
    return hashBytes(bytes);
  }

  return { hex, hashBytes };
})();

const hashPassword = (password, salt) => SHA256.hex(`${salt}:${password}`);

/* ==========================================================================
   5. СЕРВИСЫ ДАННЫХ
   authService и orderService сейчас работают с localStorage.
   Чтобы подключить облачную базу (например, Supabase), достаточно
   переписать тела этих методов — интерфейс (async-функции) не меняется.
   ========================================================================== */
const publicUser = (u) => (u ? { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt } : null);

const authService = {
  /** Регистрация: { name, email, password } → user */
  async register({ name, email, password }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = normalizeEmail(email);
    if (!cleanName) throw new Error('Введите имя');
    if (!cleanEmail) throw new Error('Введите почту');
    if (!isValidEmail(cleanEmail)) throw new Error('Введите корректный email, например name@mail.com');
    if (!password) throw new Error('Придумайте пароль');
    if (String(password).length < 6) throw new Error('Пароль должен содержать минимум 6 символов');

    const users = storage.get(STORAGE_KEYS.USERS, []);
    if (users.some((u) => u.email === cleanEmail)) {
      throw new Error('Эта почта уже зарегистрирована. Войдите в аккаунт.');
    }
    const salt = randomId(16);
    const user = {
      id: `u_${randomId(8)}`,
      name: cleanName,
      email: cleanEmail,
      salt,
      passwordHash: await hashPassword(password, salt),
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    if (!storage.set(STORAGE_KEYS.USERS, users)) throw new Error('Не удалось сохранить данные: localStorage недоступен в этом браузере');
    storage.set(STORAGE_KEYS.SESSION, { userId: user.id, at: Date.now() });
    return publicUser(user);
  },

  /** Вход: { email, password } → user */
  async login({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) throw new Error('Введите почту');
    if (!isValidEmail(cleanEmail)) throw new Error('Введите корректный email');
    if (!password) throw new Error('Введите пароль');
    const users = storage.get(STORAGE_KEYS.USERS, []);
    const user = users.find((u) => u.email === cleanEmail);
    if (!user) throw new Error('Аккаунт с такой почтой не найден в этом браузере. Зарегистрируйтесь.');
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.passwordHash) throw new Error('Неверный пароль');
    storage.set(STORAGE_KEYS.SESSION, { userId: user.id, at: Date.now() });
    return publicUser(user);
  },

  /** Выход */
  async logout() {
    storage.remove(STORAGE_KEYS.SESSION);
  },

  /** Текущий пользователь или null */
  async getCurrentUser() {
    const session = storage.get(STORAGE_KEYS.SESSION, null);
    if (!session || !session.userId) return null;
    const users = storage.get(STORAGE_KEYS.USERS, []);
    return publicUser(users.find((u) => u.id === session.userId));
  },
};

const orderService = {
  /** Сохранить заказ → order */
  async create(order) {
    const orders = storage.get(STORAGE_KEYS.ORDERS, []);
    orders.unshift(order);
    storage.set(STORAGE_KEYS.ORDERS, orders.slice(0, 300));
    return order;
  },

  /** Заказы пользователя (новые сверху) */
  async listByUser(userId) {
    if (!userId) return [];
    return storage.get(STORAGE_KEYS.ORDERS, []).filter((o) => o.userId === userId);
  },
};

/* ==========================================================================
   6. CSV-парсер и загрузка товаров из Google Таблицы
   Колонки: id, brand, name, category, subcategory, volume, price,
            old_price, description, image, available
   ========================================================================== */
function parseCSV(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n') {
      row.push(field); rows.push(row); row = []; field = '';
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
}

function parsePrice(v) {
  const s = String(v == null ? '' : v).replace(/[\s  ]/g, '').replace(',', '.').replace(/[^\d.]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

/** Ссылки Google Drive вида /file/d/ID/view → прямая картинка */
function normalizeImageUrl(url) {
  let u = String(url || '').trim().replace(/^["'\s]+|["'\s]+$/g, '');
  if (!u) return '';
  if (u.startsWith('//')) u = `https:${u}`;
  // Google Диск: /file/d/ID/view, /open?id=ID, /uc?id=ID, /file/u/0/d/ID/view
  const m = u.match(/drive\.google\.com\/(?:file\/(?:u\/\d+\/)?d\/|open\?(?:[^#]*&)?id=|uc\?(?:[^#]*&)?id=|thumbnail\?(?:[^#]*&)?id=)([\w-]{10,})/)
    || u.match(/docs\.google\.com\/(?:uc|open)\?(?:[^#]*&)?id=([\w-]{10,})/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800`;
  // Dropbox: ?dl=0 → ?raw=1
  if (/^https?:\/\/(www\.)?dropbox\.com\//i.test(u)) return u.replace(/([?&])dl=\d/, '$1raw=1').replace(/^(https?:\/\/[^?]+)$/, '$1?raw=1');
  if (!/^(https?:\/\/|data:image\/|\/|\.\/)/i.test(u)) return ''; // не ссылка — используем заглушку
  return u;
}

function canonical(value, list) {
  const v = String(value || '').trim();
  if (!v) return '';
  const found = list.find((x) => norm(x) === norm(v));
  return found || v;
}

const CATEGORY_DESCRIPTIONS = {
  'Для ванны': 'Превращает обычную ванну в домашний спа-ритуал: мягко ухаживает за кожей и наполняет ванную комнату ароматом.',
  'Для волос': 'Бережно ухаживает за волосами по всей длине, придаёт мягкость, блеск и облегчает расчёсывание.',
  'Для лица': 'Подходит для ежедневного ухода, деликатно работает с кожей и хорошо сочетается с другими средствами ритуала.',
  'Для рук и ногтей': 'Питает и смягчает кожу рук, укрепляет ногти и ухаживает за кутикулой. Быстро впитывается, не оставляет липкости.',
  'Для тела': 'Делает кожу мягкой, гладкой и увлажнённой, оставляет на теле лёгкий ненавязчивый аромат.',
  'Подарочные наборы': 'Красиво упакованный набор — готовый подарок к празднику, дню рождения или просто так.',
  'Для мужчин': 'Средство, созданное с учётом особенностей мужской кожи: ухаживает без лишнего блеска и тяжести.',
  'Разное': 'Полезная мелочь для бьюти-ритуала, которая делает уход удобнее и приятнее.',
  'SPF++': 'Защищает кожу от UVA/UVB-излучения и фотостарения. Наносите за 15 минут до выхода на солнце и обновляйте каждые 2 часа.',
  'Для детей': 'Мягкая гипоаллергенная формула для деликатной детской кожи, без резких отдушек.',
  'Для ног': 'Смягчает огрубевшую кожу стоп, снимает усталость и дарит ощущение свежести.',
  'Декоративная косметика': 'Стойкая формула, комфортная текстура и красивый финиш для повседневного и вечернего макияжа.',
  'Парфюм и ароматы для дома': 'Многогранный аромат, который создаёт настроение и надолго остаётся с вами или в вашем доме.',
};

function normalizeProduct(raw, index) {
  const category = canonical(raw.category, CATEGORIES) || 'Разное';
  const subcategory = canonical(raw.subcategory, SUBCATEGORIES[category] || []);
  const price = parsePrice(raw.price);
  const oldPrice = parsePrice(raw.old_price);
  const p = {
    id: String(raw.id || '').trim() || `item-${index + 1}`,
    brand: String(raw.brand || '').trim(),
    name: String(raw.name || '').trim() || 'Без названия',
    category,
    subcategory,
    volume: String(raw.volume || '').trim(),
    price,
    oldPrice: oldPrice > price ? oldPrice : 0,
    description: String(raw.description || '').trim(),
    image: normalizeImageUrl(raw.image),
    order: index,
  };
  if (!p.description) {
    p.description = `${p.name}${p.brand ? ` от ${p.brand}` : ''}. ${CATEGORY_DESCRIPTIONS[category] || 'Качественное средство для ежедневного ухода.'}`;
  }
  p.searchText = norm([p.name, p.brand, p.id, p.category, p.subcategory, p.volume].join(' '));
  return p;
}

function rowsToProducts(rows) {
  if (!rows.length) return [];
  const header = rows[0].map((h) => norm(h).replace(/[\s-]+/g, '_'));
  const hasAvailable = header.includes('available');
  const list = [];
  rows.slice(1).forEach((cells) => {
    const raw = {};
    header.forEach((key, i) => { raw[key] = cells[i] != null ? cells[i] : ''; });
    if (hasAvailable && String(raw.available).trim() !== '1') return;
    if (!String(raw.name || '').trim() && !String(raw.brand || '').trim()) return;
    list.push(raw);
  });
  const seen = new Set();
  return list.map((raw, i) => {
    const p = normalizeProduct(raw, i);
    if (seen.has(p.id)) p.id = `${p.id}-${i + 1}`;
    seen.add(p.id);
    return p;
  });
}

function withCacheBust(url) {
  return `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
}

async function fetchWithTimeout(url, ms) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    return await fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const productService = {
  async load() {
    const url = String(CONFIG.GOOGLE_SHEET_CSV_URL || '').trim();
    if (!url) return { products: getDemoProducts(), source: 'demo', reason: 'Ссылка на Google Таблицу не указана' };
    try {
      const res = await fetchWithTimeout(withCacheBust(url), 12000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (/^\s*<(!doctype|html)/i.test(text)) throw new Error('Вместо CSV пришла HTML-страница — проверьте, что таблица опубликована в формате CSV');
      const products = rowsToProducts(parseCSV(text));
      if (!products.length) return { products: getDemoProducts(), source: 'demo', reason: 'Таблица пока пустая' };
      return { products, source: 'sheet', reason: '' };
    } catch (err) {
      console.warn('[Каталог] Не удалось загрузить Google Таблицу, показываем демо-товары.', err);
      return { products: getDemoProducts(), source: 'demo', reason: 'Не удалось загрузить таблицу' };
    }
  },
};

/* ==========================================================================
   7. Демо-товары (показываются, если таблица не подключена/пуста/недоступна)
   [категория, подкатегория, бренд, название, объём, цена, старая цена]
   ========================================================================== */
const [C_BATH, C_HAIR, C_FACE, C_HANDS, C_BODY, C_GIFT, C_MEN, C_MISC, C_SPF, C_KIDS, C_FEET, C_MAKEUP, C_PERF] = CATEGORIES;
const [S_BOMBS, S_SALT] = SUBCATEGORIES[C_BATH];
const [S_EYES, S_SERUM, S_CREAM, S_MASK, S_CLEAN, S_REMOVER, S_LIPS, S_TONER] = SUBCATEGORIES[C_FACE];

const DEMO_ROWS = [
  [C_BATH, S_BOMBS, 'Bubble Joy', 'Бурлящий шарик «Лаванда и мёд»', '120 г', 290, 350],
  [C_BATH, S_BOMBS, 'Bubble Joy', 'Бурлящий шарик «Клубничный милкшейк»', '120 г', 290, 0],
  [C_BATH, S_BOMBS, 'Bubble Joy', 'Пластилин для ванны «Морской бриз»', '150 г', 450, 0],
  [C_BATH, S_BOMBS, 'Mira Organic', 'Набор бурлящих шариков «Цветочный сад»', '6 × 40 г', 890, 1050],
  [C_BATH, S_BOMBS, 'Bubble Joy', 'Бурлящий шарик с лепестками розы', '140 г', 320, 0],
  [C_BATH, S_SALT, 'Nordic Botanica', 'Морская соль для ванны «Эвкалипт»', '500 г', 520, 0],
  [C_BATH, S_SALT, 'Mira Organic', 'Пена для ванны «Ваниль и кокос»', '500 мл', 680, 790],
  [C_BATH, S_SALT, 'Nordic Botanica', 'Соль Мёртвого моря с маслом розмарина', '700 г', 750, 0],
  [C_BATH, S_SALT, 'Velvet Rose', 'Пена для ванны «Пион и роза»', '400 мл', 720, 0],
  [C_BATH, S_SALT, 'Aqua Derm', 'Расслабляющая соль для ванны с магнием', '1 кг', 890, 990],

  [C_HAIR, '', 'Pure Lab', 'Шампунь для объёма с кератином', '300 мл', 890, 0],
  [C_HAIR, '', 'Pure Lab', 'Бальзам-кондиционер восстанавливающий', '250 мл', 850, 0],
  [C_HAIR, '', 'Nordic Botanica', 'Маска для волос с маслом арганы', '200 мл', 1150, 1350],
  [C_HAIR, '', 'Seoul Glow', 'Несмываемая сыворотка для кончиков', '100 мл', 990, 0],
  [C_HAIR, '', 'Mira Organic', 'Сухой шампунь «Свежесть»', '150 мл', 690, 0],
  [C_HAIR, '', 'Velvet Rose', 'Масло для волос «Шёлковый блеск»', '50 мл', 1290, 1490],
  [C_HAIR, '', 'Pure Lab', 'Термозащитный спрей до 230 °C', '150 мл', 780, 0],

  [C_FACE, S_EYES, 'Seoul Glow', 'Гидрогелевые патчи для глаз с золотом', '60 шт', 1190, 1450],
  [C_FACE, S_EYES, 'Aqua Derm', 'Крем для век с кофеином', '15 мл', 1490, 0],
  [C_FACE, S_EYES, 'Lumière', 'Сыворотка-роллер для глаз с пептидами', '15 мл', 1690, 1890],
  [C_FACE, S_SERUM, 'Lumière', 'Сыворотка с витамином C 15%', '30 мл', 2190, 2590],
  [C_FACE, S_SERUM, 'Aqua Derm', 'Сыворотка с гиалуроновой кислотой', '30 мл', 1690, 0],
  [C_FACE, S_SERUM, 'Seoul Glow', 'Сыворотка с ниацинамидом 10% и цинком', '30 мл', 1390, 0],
  [C_FACE, S_CREAM, 'Aqua Derm', 'Увлажняющий крем с церамидами', '50 мл', 1790, 0],
  [C_FACE, S_CREAM, 'Lumière', 'Ночной крем с ретинолом 0,3%', '50 мл', 2490, 2890],
  [C_FACE, S_CREAM, 'Nordic Botanica', 'Масло для лица с шиповником', '30 мл', 1350, 0],
  [C_FACE, S_MASK, 'Seoul Glow', 'Тканевая маска с центеллой', '1 шт', 150, 0],
  [C_FACE, S_MASK, 'Mira Organic', 'Очищающая глиняная маска', '100 мл', 890, 990],
  [C_FACE, S_MASK, 'Lumière', 'Ночная маска для лица и шеи «Лифтинг»', '75 мл', 1890, 0],
  [C_FACE, S_CLEAN, 'Aqua Derm', 'Гель для умывания для чувствительной кожи', '200 мл', 890, 0],
  [C_FACE, S_CLEAN, 'Seoul Glow', 'Пенка для умывания с зелёным чаем', '150 мл', 790, 890],
  [C_FACE, S_CLEAN, 'Pure Lab', 'Энзимная пудра для умывания', '60 г', 1190, 0],
  [C_FACE, S_REMOVER, 'Aqua Derm', 'Мицеллярная вода для снятия макияжа', '400 мл', 750, 850],
  [C_FACE, S_REMOVER, 'Seoul Glow', 'Гидрофильное масло', '200 мл', 1150, 0],
  [C_FACE, S_REMOVER, 'Lumière', 'Очищающий бальзам для снятия макияжа', '100 мл', 1490, 0],
  [C_FACE, S_LIPS, 'Velvet Rose', 'Бальзам для губ «Роза»', '10 мл', 390, 0],
  [C_FACE, S_LIPS, 'Seoul Glow', 'Ночная маска для губ «Ягоды»', '20 г', 690, 790],
  [C_FACE, S_LIPS, 'Mira Organic', 'Сахарный скраб для губ', '15 г', 450, 0],
  [C_FACE, S_TONER, 'Seoul Glow', 'Тонер с рисовой водой', '200 мл', 990, 0],
  [C_FACE, S_TONER, 'Aqua Derm', 'Успокаивающий тоник с пантенолом', '200 мл', 890, 0],
  [C_FACE, S_TONER, 'Pure Lab', 'Тоник-пилинг с AHA/BHA кислотами', '150 мл', 1290, 1490],

  [C_HANDS, '', 'Velvet Rose', 'Крем для рук «Пион»', '75 мл', 450, 0],
  [C_HANDS, '', 'Nordic Botanica', 'Крем для рук с маслом ши', '100 мл', 520, 590],
  [C_HANDS, '', 'Pure Lab', 'Масло для кутикулы «Миндаль»', '10 мл', 390, 0],
  [C_HANDS, '', 'Mira Organic', 'Скраб для рук «Цитрус»', '150 мл', 590, 0],
  [C_HANDS, '', 'Velvet Rose', 'Набор мини-кремов для рук', '3 × 30 мл', 890, 1050],
  [C_HANDS, '', 'Pure Lab', 'Укрепитель для ногтей', '11 мл', 490, 0],

  [C_BODY, '', 'Mira Organic', 'Баттер для тела «Кокос»', '200 мл', 1190, 1400],
  [C_BODY, '', 'Mira Organic', 'Солевой скраб «Кокос и морская соль»', '300 г', 990, 0],
  [C_BODY, '', 'Nordic Botanica', 'Гель для душа «Хвоя и мята»', '400 мл', 590, 0],
  [C_BODY, '', 'Velvet Rose', 'Молочко для тела «Белый чай»', '250 мл', 850, 0],
  [C_BODY, '', 'Aqua Derm', 'Лосьон для сухой кожи тела с мочевиной 10%', '400 мл', 1290, 1490],
  [C_BODY, '', 'Lumière', 'Сухое масло для тела с шиммером', '100 мл', 1590, 0],
  [C_BODY, '', 'Nordic Botanica', 'Кофейный скраб для тела', '250 г', 790, 0],

  [C_GIFT, '', 'Velvet Rose', 'Подарочный набор «Розовый сад»', '3 предмета', 2490, 2990],
  [C_GIFT, '', 'Mira Organic', 'Подарочный набор «Кокосовый рай»', '4 предмета', 2890, 0],
  [C_GIFT, '', 'Seoul Glow', 'Набор тканевых масок «7 дней красоты»', '7 шт', 990, 1190],
  [C_GIFT, '', 'Lumière', 'Подарочный набор «Сияние кожи»', '3 предмета', 4290, 4990],
  [C_GIFT, '', 'Barber Line', 'Мужской набор «Классика»', '3 предмета', 2390, 0],

  [C_MEN, '', 'Barber Line', 'Гель для бритья', '200 мл', 590, 0],
  [C_MEN, '', 'Barber Line', 'Бальзам после бритья', '100 мл', 690, 790],
  [C_MEN, '', 'Barber Line', 'Масло для бороды «Кедр»', '30 мл', 790, 0],
  [C_MEN, '', 'Barber Line', 'Шампунь и гель для душа 3 в 1', '400 мл', 650, 0],
  [C_MEN, '', 'Barber Line', 'Матирующий крем для лица', '50 мл', 990, 0],

  [C_MISC, '', 'Pure Lab', 'Спонж для макияжа', '1 шт', 290, 0],
  [C_MISC, '', 'Mira Organic', 'Мыло ручной работы «Овсянка»', '100 г', 250, 0],
  [C_MISC, '', 'Pure Lab', 'Косметичка дорожная', '1 шт', 790, 990],
  [C_MISC, '', 'Nordic Botanica', 'Щётка для сухого массажа', '1 шт', 690, 0],
  [C_MISC, '', 'Pure Lab', 'Резинки-спиральки для волос', '3 шт', 190, 0],

  [C_SPF, '', 'Sol Sense', 'Солнцезащитный крем для лица SPF 50+', '50 мл', 1290, 1490],
  [C_SPF, '', 'Sol Sense', 'Солнцезащитный спрей для тела SPF 30', '150 мл', 1190, 0],
  [C_SPF, '', 'Seoul Glow', 'Лёгкий флюид SPF 50 PA++++', '50 мл', 1090, 0],
  [C_SPF, '', 'Sol Sense', 'Стик SPF 50 для лица и губ', '15 г', 790, 0],
  [C_SPF, '', 'Sol Sense', 'Гель после загара с алоэ', '200 мл', 690, 0],

  [C_KIDS, '', 'Little Cloud', 'Детский шампунь «Без слёз»', '250 мл', 490, 0],
  [C_KIDS, '', 'Little Cloud', 'Детский крем под подгузник', '75 мл', 390, 0],
  [C_KIDS, '', 'Little Cloud', 'Пена для купания «Банан»', '300 мл', 450, 520],
  [C_KIDS, '', 'Little Cloud', 'Детский солнцезащитный крем SPF 50', '100 мл', 890, 0],
  [C_KIDS, '', 'Little Cloud', 'Детская зубная паста «Клубника»', '50 мл', 290, 0],

  [C_FEET, '', 'Soft Feet', 'Крем для ног с мочевиной 15%', '75 мл', 490, 0],
  [C_FEET, '', 'Soft Feet', 'Отшелушивающие носочки для ног', '1 пара', 590, 690],
  [C_FEET, '', 'Soft Feet', 'Охлаждающий гель для ног с ментолом', '100 мл', 520, 0],
  [C_FEET, '', 'Soft Feet', 'Скраб для пяток с пемзой', '150 мл', 450, 0],

  [C_MAKEUP, '', 'Velvet Rose', 'Матовая помада «Нюд»', '3,5 г', 790, 0],
  [C_MAKEUP, '', 'Lumière', 'Тональный крем «Сияние»', '30 мл', 1690, 1990],
  [C_MAKEUP, '', 'Velvet Rose', 'Тушь для ресниц «Объём»', '10 мл', 690, 0],
  [C_MAKEUP, '', 'Lumière', 'Палетка теней «Тёплый нюд»', '9 цветов', 1490, 0],
  [C_MAKEUP, '', 'Seoul Glow', 'Тинт для губ «Вишня»', '4 г', 590, 690],
  [C_MAKEUP, '', 'Velvet Rose', 'Кремовые румяна', '5 г', 750, 0],
  [C_MAKEUP, '', 'Lumière', 'Хайлайтер «Жемчуг»', '8 г', 890, 0],

  [C_PERF, '', 'Atelier Parfum', 'Парфюмерная вода «Белый мускус»', '50 мл', 3490, 3990],
  [C_PERF, '', 'Atelier Parfum', 'Туалетная вода «Цитрус и бергамот»', '100 мл', 2890, 0],
  [C_PERF, '', 'Atelier Parfum', 'Аромадиффузор «Сандал»', '100 мл', 1690, 0],
  [C_PERF, '', 'Nordic Botanica', 'Ароматическая свеча «Хвойный лес»', '200 г', 1290, 1450],
  [C_PERF, '', 'Velvet Rose', 'Спрей для дома «Пион»', '100 мл', 890, 0],
  [C_PERF, '', 'Atelier Parfum', 'Масляные духи «Ваниль»', '10 мл', 1190, 0],
];

function getDemoProducts() {
  return DEMO_ROWS.map((r, i) => normalizeProduct({
    id: `BS-${1001 + i}`,
    category: r[0],
    subcategory: r[1],
    brand: r[2],
    name: r[3],
    volume: r[4],
    price: r[5],
    old_price: r[6] || '',
    description: '',
    image: '',
    available: '1',
  }, i));
}

/* ==========================================================================
   8. Заглушки изображений (SVG-упаковка с названием бренда)
   ========================================================================== */
const PALETTES = {
  'Для ванны': ['#efe3ea', '#f9f2f5', '#c99fb3', '#5a3b48'],
  'Для волос': ['#e2e9e8', '#f5f8f7', '#7d9a96', '#2f4442'],
  'Для лица': ['#efe8dd', '#fbf7f0', '#c9a978', '#4a3a24'],
  'Для рук и ногтей': ['#ebe4ee', '#faf6fb', '#b39bc0', '#46384f'],
  'Для тела': ['#e9e4dc', '#f8f5ef', '#b9a993', '#3d342a'],
  'Подарочные наборы': ['#f0e1dc', '#fbf1ee', '#c4776a', '#5a2c25'],
  'Для мужчин': ['#dfe2e5', '#f3f4f6', '#4a5560', '#1f262d'],
  'Разное': ['#e8e8e3', '#f7f7f3', '#9a9a8e', '#3a3a33'],
  'SPF++': ['#f3ead4', '#fffaf0', '#e0b44f', '#5a4513'],
  'Для детей': ['#e1ecf3', '#f5fafd', '#7fb0cf', '#244458'],
  'Для ног': ['#e2ece4', '#f4faf5', '#7fa98a', '#2b4632'],
  'Декоративная косметика': ['#f1e0e2', '#fcf3f4', '#b8505e', '#4f1d24'],
  'Парфюм и ароматы для дома': ['#e9e2d6', '#f7f2ea', '#a8895a', '#3b2f1c'],
};
const PALETTE_LIST = Object.values(PALETTES);

function paletteFor(category) {
  if (PALETTES[category]) return PALETTES[category];
  let h = 0;
  for (const ch of String(category)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE_LIST[h % PALETTE_LIST.length];
}

const CATEGORY_SHAPES = {
  'Для ванны': 'ball', 'Для волос': 'pump', 'Для лица': 'dropper', 'Для рук и ногтей': 'tube',
  'Для тела': 'jar', 'Подарочные наборы': 'box', 'Для мужчин': 'pump', 'Разное': 'box', 'SPF++': 'tube',
  'Для детей': 'pump', 'Для ног': 'tube', 'Декоративная косметика': 'lipstick', 'Парфюм и ароматы для дома': 'perfume',
};

function shapeFor(p) {
  // Сначала смотрим на название товара, затем на подкатегорию
  return shapeByText(norm(p.name)) || shapeByText(norm(p.subcategory)) || CATEGORY_SHAPES[p.category] || 'jar';
}

function shapeByText(n) {
  if (!n) return '';
  if (/шарик|пластилин/.test(n)) return 'ball';
  if (/набор/.test(n)) return 'box';
  if (/помад|тинт|стик/.test(n)) return 'lipstick';
  if (/парфюм|туалетная вода|духи|диффузор|спрей для дома/.test(n)) return 'perfume';
  if (/крем для (рук|ног|век)|зубная|гель для бритья|солнцезащитный крем|гель после|под подгузник|скраб для пяток/.test(n)) return 'tube';
  if (/сыворот|масло|флюид|роллер|укрепитель/.test(n)) return 'dropper';
  if (/шампун|гель|пенк|тоник|тонер|вода|молочко|лосьон|пена|спрей|кондиционер/.test(n)) return 'pump';
  if (/баттер|скраб|маск|соль|крем|бальзам|патч|свеч|мыло|пудр|румян|хайлайтер|палетк/.test(n)) return 'jar';
  return '';
}

const xmlEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const placeholderCache = new Map();

function placeholderImage(p) {
  const key = `${p.id || ''}|${p.category}|${p.brand}|${p.name}`;
  if (placeholderCache.has(key)) return placeholderCache.get(key);

  const [bg, body, accent, ink] = paletteFor(p.category);
  const shape = shapeFor(p);
  const label = (p.brand || CONFIG.SHOP_NAME).toLowerCase();
  const fs = (w, max) => Math.max(10, Math.min(max, Math.floor((w * 1.75) / Math.max(label.length, 4))));
  const text = (x, y, w, max, fill = ink) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="Didot,'Bodoni MT','Playfair Display',Georgia,serif" font-size="${fs(w, max)}" fill="${fill}">${xmlEsc(label)}</text>`;

  let art;
  switch (shape) {
    case 'ball':
      art = `<circle cx="200" cy="250" r="96" fill="${body}" stroke="${accent}" stroke-opacity=".35" stroke-width="2"/>
        <circle cx="160" cy="205" r="6" fill="${accent}" opacity=".55"/><circle cx="238" cy="215" r="4" fill="${accent}" opacity=".5"/>
        <circle cx="250" cy="300" r="7" fill="${accent}" opacity=".45"/><circle cx="150" cy="300" r="4" fill="${accent}" opacity=".5"/>
        <circle cx="205" cy="180" r="3" fill="${accent}" opacity=".6"/>${text(200, 262, 150, 28)}`;
      break;
    case 'pump':
      art = `<rect x="168" y="112" width="64" height="24" rx="6" fill="${accent}"/><rect x="226" y="118" width="46" height="10" rx="4" fill="${accent}"/>
        <rect x="182" y="134" width="36" height="34" fill="${accent}" opacity=".85"/>
        <rect x="142" y="166" width="116" height="180" rx="22" fill="${body}" stroke="${accent}" stroke-opacity=".4" stroke-width="2"/>
        <rect x="156" y="236" width="88" height="1" fill="${ink}" opacity=".25"/>${text(200, 268, 100, 20)}`;
      break;
    case 'dropper':
      art = `<rect x="182" y="96" width="36" height="58" rx="18" fill="${ink}" opacity=".85"/><rect x="172" y="148" width="56" height="50" rx="6" fill="${ink}"/>
        <rect x="150" y="196" width="100" height="150" rx="16" fill="${accent}" opacity=".85"/>
        <rect x="160" y="236" width="80" height="66" rx="4" fill="${body}"/>${text(200, 275, 74, 16)}`;
      break;
    case 'tube':
      art = `<rect x="134" y="76" width="132" height="18" rx="3" fill="${body}" stroke="${accent}" stroke-opacity=".4" stroke-width="2"/>
        <path d="M138 92 L262 92 L248 290 L152 290 Z" fill="${body}" stroke="${accent}" stroke-opacity=".4" stroke-width="2"/>
        <rect x="164" y="288" width="72" height="58" rx="8" fill="${accent}"/>${text(200, 196, 100, 22)}`;
      break;
    case 'box':
      art = `<polygon points="120,124 150,100 300,100 270,124" fill="${accent}" opacity=".35"/>
        <polygon points="270,124 300,100 300,322 270,346" fill="${accent}" opacity=".55"/>
        <rect x="120" y="124" width="150" height="222" fill="${body}" stroke="${accent}" stroke-opacity=".4" stroke-width="2"/>
        <rect x="186" y="124" width="18" height="222" fill="${accent}" opacity=".7"/>
        <ellipse cx="180" cy="112" rx="22" ry="12" fill="${accent}"/><ellipse cx="212" cy="112" rx="22" ry="12" fill="${accent}"/>
        <rect x="132" y="270" width="126" height="40" fill="${body}"/>${text(195, 297, 120, 20)}`;
      break;
    case 'perfume':
      art = `<rect x="168" y="92" width="64" height="54" rx="8" fill="${ink}"/><rect x="186" y="144" width="28" height="24" fill="${accent}"/>
        <rect x="124" y="166" width="152" height="180" rx="26" fill="${accent}" opacity=".55" stroke="${accent}" stroke-width="2"/>
        <rect x="140" y="182" width="18" height="140" rx="9" fill="#fff" opacity=".35"/>
        <rect x="160" y="236" width="80" height="50" rx="3" fill="${body}"/>${text(200, 267, 74, 16)}`;
      break;
    case 'lipstick':
      art = `<path d="M172 150 L172 112 Q200 64 228 92 L228 150 Z" fill="${accent}"/>
        <rect x="170" y="148" width="60" height="62" fill="${accent}" opacity=".75"/><rect x="160" y="206" width="80" height="14" fill="${body}"/>
        <rect x="160" y="218" width="80" height="128" rx="8" fill="${ink}"/>${text(200, 288, 72, 15, body)}`;
      break;
    default: // jar
      art = `<rect x="112" y="150" width="176" height="46" rx="10" fill="${accent}"/>
        <rect x="104" y="190" width="192" height="156" rx="30" fill="${body}" stroke="${accent}" stroke-opacity=".4" stroke-width="2"/>
        ${text(200, 276, 168, 30)}<rect x="160" y="292" width="80" height="1" fill="${ink}" opacity=".3"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${bg}"/><circle cx="330" cy="70" r="130" fill="#fff" opacity=".35"/><ellipse cx="200" cy="350" rx="118" ry="13" fill="#000" opacity=".07"/>${art}</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  placeholderCache.set(key, url);
  return url;
}

const imgSrc = (p) => (p.image ? p.image : placeholderImage(p));

function productImg(p, cls = '', eager = false) {
  return `<img src="${esc(imgSrc(p))}" alt="${esc(`${p.brand} ${p.name}`.trim())}" ${eager ? '' : 'loading="lazy"'} decoding="async" data-pid="${esc(p.id)}" ${cls ? `class="${cls}"` : ''}>`;
}

/* ==========================================================================
   9. Состояние приложения
   ========================================================================== */
const state = {
  loading: true,
  products: [],
  byId: new Map(),
  source: 'demo',
  sourceReason: '',
  categories: CATEGORIES.slice(),
  subcats: {},
  catCount: new Map(),
  subCount: new Map(),
  cart: storage.get(STORAGE_KEYS.CART, []),
  user: null,
  modalQty: 1,
  modalProductId: null,
};

function buildTaxonomy() {
  const cats = CATEGORIES.slice();
  const subcats = {};
  const catCount = new Map();
  const subCount = new Map();
  cats.forEach((c) => { subcats[c] = (SUBCATEGORIES[c] || []).slice(); });

  state.products.forEach((p) => {
    if (!cats.includes(p.category)) { cats.push(p.category); subcats[p.category] = []; }
    catCount.set(p.category, (catCount.get(p.category) || 0) + 1);
    if (p.subcategory) {
      if (!subcats[p.category].includes(p.subcategory)) subcats[p.category].push(p.subcategory);
      const k = `${p.category}||${p.subcategory}`;
      subCount.set(k, (subCount.get(k) || 0) + 1);
    }
  });
  Object.assign(state, { categories: cats, subcats, catCount, subCount });
}

/* ==========================================================================
   10. Корзина
   ========================================================================== */
const saveCart = () => storage.set(STORAGE_KEYS.CART, state.cart);
const cartQty = (id) => (state.cart.find((i) => i.id === id) || { qty: 0 }).qty;

function cartDetailed() {
  return state.cart
    .map((i) => ({ ...i, product: state.byId.get(i.id) }))
    .filter((i) => i.product);
}

function cartTotals() {
  const items = cartDetailed();
  return {
    items,
    count: items.reduce((s, i) => s + i.qty, 0),
    sum: items.reduce((s, i) => s + i.qty * i.product.price, 0),
  };
}

function addToCart(id, qty = 1) {
  const p = state.byId.get(id);
  if (!p) return;
  const item = state.cart.find((i) => i.id === id);
  if (item) item.qty = Math.min(99, item.qty + qty);
  else state.cart.push({ id, qty: Math.min(99, qty) });
  saveCart();
  updateCartUI();
  const btn = $('.cart-btn');
  btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
  toast(`«${p.name}» — в корзине`);
}

function setCartQty(id, qty) {
  if (qty <= 0) state.cart = state.cart.filter((i) => i.id !== id);
  else {
    const item = state.cart.find((i) => i.id === id);
    if (item) item.qty = Math.min(99, qty);
  }
  saveCart();
  updateCartUI();
}

function clearCart() {
  state.cart = [];
  saveCart();
  updateCartUI();
}

/* ==========================================================================
   11. Роутинг (hash-навигация: работает на Vercel и при открытии файла)
   ========================================================================== */
function parseHash() {
  const raw = location.hash.replace(/^#/, '');
  const qIndex = raw.indexOf('?');
  const path = (qIndex >= 0 ? raw.slice(0, qIndex) : raw) || '/';
  const params = {};
  new URLSearchParams(qIndex >= 0 ? raw.slice(qIndex + 1) : '').forEach((v, k) => { params[k] = v; });
  return { path, params };
}

function buildHash(path, params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    if (k === 'page' && Number(v) <= 1) return;
    if (k === 'sort' && v === 'default') return;
    sp.set(k, v);
  });
  const qs = sp.toString();
  return `#${path}${qs ? `?${qs}` : ''}`;
}

const catalogLink = (params = {}) => buildHash('/catalog', params);

function navigate(hash, { replace = false } = {}) {
  if (replace) {
    history.replaceState(null, '', hash);
    handleRoute();
  } else if (location.hash === hash) {
    handleRoute();
  } else {
    location.hash = hash;
  }
}

let lastRoute = null;

function renderRoute(route) {
  let html;
  let title = '';
  switch (route.path) {
    case '/':
      html = renderHome();
      title = '';
      break;
    case '/catalog': {
      const res = renderCatalog(route.params);
      html = res.html;
      title = res.title;
      break;
    }
    case '/account':
      html = renderAccount();
      title = 'Личный кабинет';
      break;
    case '/contacts':
      html = renderContactsPage();
      title = 'Контакты';
      break;
    default:
      html = `<section class="container"><div class="guest-box" style="margin-top:40px"><h1>Страница не найдена</h1><p class="muted">Возможно, ссылка устарела.</p><a class="btn btn--dark" href="#/">На главную</a></div></section>`;
      title = 'Страница не найдена';
  }
  $('#app').innerHTML = html;
  document.title = title ? `${title} — ${CONFIG.SHOP_NAME}` : `${CONFIG.SHOP_NAME} — магазин косметики`;
  if (route.path === '/account') loadAccountOrders();
}

function handleRoute() {
  const route = parseHash();
  closeAll();
  renderRoute(route);

  if (lastRoute && lastRoute.path === '/catalog' && route.path === '/catalog') {
    if ((lastRoute.params.page || '1') !== (route.params.page || '1')) scrollToCatalogTop();
  } else if (lastRoute) {
    window.scrollTo(0, 0);
  }
  lastRoute = route;
  syncSearchInput(route);
}

function scrollToCatalogTop() {
  const el = $('#catalogTop');
  if (!el) return;
  const headerH = $('#header').offsetHeight;
  const y = el.getBoundingClientRect().top + window.scrollY - headerH - 8;
  window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}

function syncSearchInput(route) {
  const input = $('#searchInput');
  if (document.activeElement === input) return;
  input.value = route.path === '/catalog' ? (route.params.q || '') : '';
}

/* ==========================================================================
   12. Шаблоны: общие элементы
   ========================================================================== */
const catTag = (c) => `( ${esc(String(c).toLowerCase())} )`;

function productCard(p) {
  const disc = discountPercent(p);
  const qty = cartQty(p.id);
  return `
    <article class="card" data-action="open-product" data-id="${esc(p.id)}" tabindex="0" aria-label="${esc(p.name)}">
      <div class="card__media">
        <div class="card__top">
          <span class="tag">${catTag(p.subcategory || p.category)}</span>
          <span class="arrow-btn" aria-hidden="true">↗</span>
        </div>
        ${disc ? `<span class="badge-sale card__sale">−${disc}%</span>` : ''}
        ${productImg(p)}
      </div>
      <div class="card__body">
        ${p.brand ? `<div class="card__brand">${esc(p.brand)}</div>` : ''}
        <h3 class="card__name">${esc(p.name)}</h3>
        <div class="card__meta">${[p.volume, `арт. ${p.id}`].filter(Boolean).map(esc).join(' · ')}</div>
        <div class="card__bottom">
          <div class="price ${disc ? 'price--sale' : ''}">${money(p.price)}${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
          ${addButton(p.id, qty)}
        </div>
      </div>
    </article>`;
}

function addButton(id, qty) {
  return `<button class="btn btn--dark btn--sm ${qty ? 'is-added' : ''}" type="button" data-action="add-to-cart" data-id="${esc(id)}">${qty ? `В корзине · ${qty}` : 'В корзину'}</button>`;
}

const skeletonGrid = (n) => `<div class="grid">${Array.from({ length: n }, () => '<div class="sk-card skeleton"></div>').join('')}</div>`;

function breadcrumbs(items) {
  return `<nav class="breadcrumbs" aria-label="Хлебные крошки">${items.map((it, i) => {
    const last = i === items.length - 1;
    const sep = last ? '' : ' <span aria-hidden="true">/</span>';
    return last ? `<span aria-current="page">${esc(it.label)}</span>` : `<a href="${esc(it.href)}">${esc(it.label)}</a>${sep}`;
  }).join(' ')}</nav>`;
}

function sectionHead(label, title, link) {
  return `<div class="section-head"><div><span class="section-label">( ${esc(label)} )</span><h2>${esc(title)}</h2></div>${link ? `<a class="link-arrow" href="${esc(link.href)}">${esc(link.label)} ↗</a>` : ''}</div>`;
}

/* ==========================================================================
   13. Главная страница
   ========================================================================== */

/* ---------- 3D-витрина из бегущих лент (hero) ---------- */
const MARQUEE_COLUMNS = 4;
const MARQUEE_DURATIONS = [38, 44, 36, 42]; // секунды на один цикл для каждой колонки

/** Товары для витрины: сначала со скидкой, затем «хиты» — по одному из каждой категории */
function marqueeProducts(P, max = 24) {
  const picked = [];
  const seen = new Set();
  const push = (p) => {
    if (p && !seen.has(p.id) && picked.length < max) { seen.add(p.id); picked.push(p); }
  };
  P.filter(discountPercent).sort((a, b) => discountPercent(b) - discountPercent(a)).forEach(push);
  const byCat = state.categories.map((c) => P.filter((p) => p.category === c));
  for (let i = 0; picked.length < max && byCat.some((l) => l.length > i); i++) byCat.forEach((l) => push(l[i]));
  return picked;
}

function marqueeCard(p, index, duplicate) {
  const disc = discountPercent(p);
  const tag = disc ? `скидка −${disc}%` : (p.volume || p.category.toLowerCase());
  return `
    <button class="mq-card ${index % 3 === 1 ? 'mq-card--dark' : ''}" type="button" data-action="open-product" data-id="${esc(p.id)}"
      ${duplicate ? 'tabindex="-1" aria-hidden="true"' : `aria-label="${esc(`${p.brand} ${p.name}, ${money(p.price)}`)}"`}>
      <span class="mq-card__img">${productImg(p, '', true)}</span>
      ${p.brand ? `<span class="mq-card__brand">${esc(p.brand)}</span>` : ''}
      <span class="mq-card__name">${esc(p.name)}</span>
      <span class="mq-card__tag">( ${esc(tag)} )</span>
      <span class="mq-card__price">${money(p.price)}${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ''}</span>
    </button>`;
}

function renderMarquee(P) {
  const items = marqueeProducts(P);
  if (!items.length) return '';
  // Минимум 4 карточки на колонку, чтобы лента всегда заполняла высоту
  let pool = items.slice();
  while (pool.length < MARQUEE_COLUMNS * 4) pool = pool.concat(items);

  const cols = Array.from({ length: MARQUEE_COLUMNS }, () => []);
  pool.forEach((p, i) => cols[i % MARQUEE_COLUMNS].push(p));

  const columns = cols.map((list, c) => {
    const cards = list.map((p, i) => marqueeCard(p, i + c, false)).join('');
    const copy = list.map((p, i) => marqueeCard(p, i + c, true)).join(''); // дубль для бесшовного цикла
    return `
      <div class="mq__col mq__col--${c % 2 === 0 ? 'down' : 'up'}">
        <div class="mq__track" style="--mq-duration:${MARQUEE_DURATIONS[c % MARQUEE_DURATIONS.length]}s">${cards}${copy}</div>
      </div>`;
  }).join('');

  return `
    <div class="mq" aria-label="Витрина товаров">
      <div class="mq__grid">${columns}</div>
      <span class="mq__mask mq__mask--top" aria-hidden="true"></span>
      <span class="mq__mask mq__mask--bottom" aria-hidden="true"></span>
      <span class="mq__mask mq__mask--left" aria-hidden="true"></span>
      <span class="mq__mask mq__mask--right" aria-hidden="true"></span>
    </div>`;
}
function renderHome() {
  if (state.loading) {
    return `<section class="container"><div class="hero hero--skeleton skeleton"></div><div class="section">${skeletonGrid(8)}</div></section>`;
  }
  const P = state.products;
  const sale = P.filter(discountPercent).sort((a, b) => discountPercent(b) - discountPercent(a));
  const hero = sale.find((p) => p.category === 'Для тела') || sale[0] || P[0];
  const second = P.find((p) => p.category === 'Для тела' && p !== hero) || P.find((p) => p !== hero) || hero;
  const star = P.find((p) => /скраб/i.test(p.name) && p !== hero) || second;
  const fresh = P.slice(-8).reverse();
  const brandCount = new Set(P.map((p) => p.brand).filter(Boolean)).size;
  const addrCount = CONFIG.ADDRESSES.length;

  const tiles = state.categories.map((c) => {
    const first = P.find((p) => p.category === c);
    const img = first ? imgSrc(first) : placeholderImage({ category: c, brand: CONFIG.SHOP_NAME, name: c, subcategory: '' });
    return `
      <a class="cat-tile" href="${esc(catalogLink({ cat: c }))}">
        <div class="cat-tile__top"><span class="tag">${catTag(c)}</span><span class="arrow-btn" aria-hidden="true">↗</span></div>
        <div class="cat-tile__img"><img src="${esc(img)}" alt="" loading="lazy" ${first ? `data-pid="${esc(first.id)}"` : ''}></div>
        <div class="cat-tile__name">${esc(c)} <span>${state.catCount.get(c) || 0}</span></div>
      </a>`;
  }).join('');

  const shopLower = CONFIG.SHOP_NAME.toLowerCase();

  return `
    <section class="container">
      <div class="hero">
        <div class="hero__text">
          <span class="tag">( мультибрендовый магазин косметики )</span>
          <h1 class="hero__title">Косметика для всего тела. <b>Для каждого.</b></h1>
          <p class="hero__lead">${P.length} ${plural(P.length, 'товар', 'товара', 'товаров')} от ${brandCount} ${plural(brandCount, 'бренда', 'брендов', 'брендов')}: уход за лицом, телом и волосами, декоративная косметика, парфюм и подарочные наборы. Оформление заказа в пару кликов — через WhatsApp.</p>
          <div class="hero__cta">
            <a class="btn btn--dark" href="${esc(catalogLink())}">Перейти в каталог</a>
            <a class="btn btn--outline" href="${esc(catalogLink({ sort: 'sale' }))}">Акции и скидки</a>
          </div>
          ${second ? `
          <button class="hero__note" type="button" data-action="open-product" data-id="${esc(second.id)}">
            <span class="hero__note-img">${productImg(second, '', true)}</span>
            <span><b>Самовывоз из ${addrCount} ${plural(addrCount, 'точки', 'точек', 'точек')} и доставка</b><small>Соберём заказ, подтвердим в WhatsApp и подготовим к выдаче в удобное время.</small></span>
          </button>` : ''}
        </div>
        <div class="hero__visual">${renderMarquee(P)}</div>
      </div>

      <div class="mission">
        <span class="section-label">( о магазине )</span>
        <div>
          <p class="mission__text">${esc(CONFIG.SHOP_NAME)} — это ощущение спа-ухода без лишнего пафоса. Мы собираем бережную косметику разных брендов в одном месте, чтобы выбирать было легко, а уход стал маленьким ежедневным ритуалом.</p>
          <div class="mission__stats">
            <div><b>${P.length}</b><span>${plural(P.length, 'товар', 'товара', 'товаров')} в каталоге</span></div>
            <div><b>${brandCount}</b><span>${plural(brandCount, 'бренд', 'бренда', 'брендов')}</span></div>
            <div><b>${addrCount}</b><span>${plural(addrCount, 'точка', 'точки', 'точек')} самовывоза</span></div>
          </div>
          <a class="btn btn--outline btn--sm" href="#/contacts">Подробнее</a>
        </div>
      </div>

      <div class="section">
        ${sectionHead('категории', 'Каталог по разделам', { href: catalogLink(), label: 'Все товары' })}
        <div class="cat-grid">${tiles}</div>
      </div>

      ${sale.length ? `
      <div class="section">
        ${sectionHead('скидки', 'Выгодные предложения', { href: catalogLink({ sort: 'sale' }), label: 'Все акции' })}
        <div class="grid">${sale.slice(0, 8).map(productCard).join('')}</div>
      </div>` : ''}
    </section>

    ${star ? `
    <section class="wordmark">
      <div class="wordmark__text" style="--len:${Math.max(6, shopLower.length)}" aria-hidden="true">${esc(shopLower)}</div>
      <div class="wordmark__stage">
        <div class="wordmark__aside">
          <span class="tag">( выбор покупателей )</span>
          <p>${esc(star.description)}</p>
        </div>
        <button class="wordmark__product" type="button" data-action="open-product" data-id="${esc(star.id)}" aria-label="${esc(star.name)}">${productImg(star)}</button>
        <div class="buy-card">
          <div class="buy-card__chips"><span>Эстетика</span><span>Комфорт</span><span>Уход</span></div>
          <div class="buy-card__row"><span class="tag">${catTag(star.category)}</span><button class="arrow-btn" type="button" data-action="open-product" data-id="${esc(star.id)}" aria-label="Подробнее">↗</button></div>
          <b>${esc(star.name)}</b>
          <div class="buy-card__row"><span class="price">${money(star.price)}</span>${addButton(star.id, cartQty(star.id))}</div>
        </div>
      </div>
    </section>` : ''}

    <section class="container">
      <div class="section">
        ${sectionHead('новинки', 'Новые поступления', { href: catalogLink(), label: 'Весь каталог' })}
        <div class="grid">${fresh.map(productCard).join('')}</div>
      </div>
      <div class="section" id="contacts">
        ${sectionHead('контакты', 'Где нас найти')}
        ${contactsBlock()}
      </div>
    </section>`;
}

/* ==========================================================================
   14. Каталог
   ========================================================================== */
function filterProducts({ q = '', cat = '', sub = '', brand = '' }) {
  let list = state.products;
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (tokens.length) list = list.filter((p) => tokens.every((t) => p.searchText.includes(t)));
  if (cat) list = list.filter((p) => p.category === cat);
  if (sub) list = list.filter((p) => p.subcategory === sub);
  if (brand) list = list.filter((p) => p.brand === brand);
  return list;
}

function sortProducts(list, sort) {
  const arr = list.slice();
  switch (sort) {
    case 'cheap': return arr.sort((a, b) => a.price - b.price || a.order - b.order);
    case 'expensive': return arr.sort((a, b) => b.price - a.price || a.order - b.order);
    case 'sale': return arr.sort((a, b) => discountPercent(b) - discountPercent(a) || a.order - b.order);
    default: return arr.sort((a, b) => a.order - b.order);
  }
}

function pageList(cur, total) {
  const set = new Set([1, total, cur - 1, cur, cur + 1]);
  if (cur <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (cur >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => set.add(n));
  const nums = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  nums.forEach((n) => {
    if (n - prev > 1) out.push('…');
    out.push(n);
    prev = n;
  });
  return out;
}

function renderPagination(page, pages, total, shownFrom, shownTo) {
  if (pages <= 1) return total ? `<p class="pagination__info">Показано ${total} ${plural(total, 'товар', 'товара', 'товаров')}</p>` : '';
  const btns = pageList(page, pages).map((n) => (n === '…'
    ? '<span class="page-gap">…</span>'
    : `<button class="page-btn ${n === page ? 'is-active' : ''}" type="button" data-action="page" data-page="${n}" ${n === page ? 'aria-current="page"' : ''}>${n}</button>`)).join('');
  return `
    <nav class="pagination" aria-label="Страницы каталога">
      <button class="page-btn" type="button" data-action="page" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Назад">← <span class="pagination__prev-text">Назад</span></button>
      ${btns}
      <button class="page-btn" type="button" data-action="page" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''} aria-label="Вперёд"><span class="pagination__next-text">Вперёд</span> →</button>
    </nav>
    <p class="pagination__info">Товары ${shownFrom}–${shownTo} из ${total} · страница ${page} из ${pages}</p>`;
}

function renderSidebar(cat, sub) {
  const links = state.categories.map((c) => {
    const active = c === cat;
    const subs = state.subcats[c] || [];
    return `
      <a class="side-link ${active ? 'is-active' : ''}" href="${esc(catalogLink({ cat: c }))}">${esc(c)} <span>${state.catCount.get(c) || 0}</span></a>
      ${active && subs.length ? `<div class="side-subs">${subs.map((s) => `
        <a class="side-sub ${s === sub ? 'is-active' : ''}" href="${esc(catalogLink({ cat: c, sub: s }))}">${esc(s)} <span>${state.subCount.get(`${c}||${s}`) || 0}</span></a>`).join('')}</div>` : ''}`;
  }).join('');
  return `
    <aside class="sidebar" aria-label="Категории">
      <div class="sidebar__title">( категории )</div>
      <a class="side-link ${!cat ? 'is-active' : ''}" href="${esc(catalogLink())}">Все товары <span>${state.products.length}</span></a>
      ${links}
    </aside>`;
}

function renderSubcats(cat, sub, params) {
  const subs = state.subcats[cat] || [];
  if (!subs.length) return '';
  const firstOf = (s) => state.products.find((p) => p.category === cat && p.subcategory === s);
  const allFirst = state.products.find((p) => p.category === cat);
  const card = (label, href, active, product, count) => `
    <a class="subcat ${active ? 'is-active' : ''}" href="${esc(href)}">
      <span class="subcat__img"><img src="${esc(product ? imgSrc(product) : placeholderImage({ category: cat, brand: CONFIG.SHOP_NAME, name: label, subcategory: label }))}" alt="" loading="lazy" ${product ? `data-pid="${esc(product.id)}"` : ''}></span>
      <span class="subcat__text"><span class="subcat__name">${esc(label)}</span><span class="subcat__count">${count} ${plural(count, 'товар', 'товара', 'товаров')}</span></span>
    </a>`;
  return `<div class="subcats" aria-label="Подкатегории">
    ${card(`Все: ${cat.toLowerCase()}`, catalogLink({ cat, q: params.q }), !sub, allFirst, state.catCount.get(cat) || 0)}
    ${subs.map((s) => card(s, catalogLink({ cat, sub: s, q: params.q }), s === sub, firstOf(s), state.subCount.get(`${cat}||${s}`) || 0)).join('')}
  </div>`;
}

function renderCatalog(params) {
  const cat = state.categories.includes(params.cat) ? params.cat : '';
  const sub = cat && (state.subcats[cat] || []).includes(params.sub) ? params.sub : '';
  const q = (params.q || '').trim();
  const sort = SORTS.some(([k]) => k === params.sort) ? params.sort : 'default';

  const title = q ? `Поиск: «${q}»` : (sub || cat || 'Все товары');
  const crumbs = [{ label: 'Главная', href: '#/' }, { label: 'Каталог', href: catalogLink() }];
  if (cat) crumbs.push({ label: cat, href: catalogLink({ cat }) });
  if (sub) crumbs.push({ label: sub, href: catalogLink({ cat, sub }) });
  if (q) crumbs.push({ label: `Поиск «${q}»`, href: '' });
  if (crumbs.length === 2) crumbs[1].href = '';

  if (state.loading) {
    return {
      title,
      html: `<section class="container catalog" id="catalogTop">${breadcrumbs(crumbs)}<div class="catalog__head"><h1>${esc(title)}</h1></div>${skeletonGrid(8)}</section>`,
    };
  }

  const scope = filterProducts({ q, cat, sub });
  const brands = [...new Set(scope.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const brand = brands.includes(params.brand) ? params.brand : '';
  const list = sortProducts(brand ? scope.filter((p) => p.brand === brand) : scope, sort);

  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / CONFIG.PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, parseInt(params.page, 10) || 1));
  const start = (page - 1) * CONFIG.PAGE_SIZE;
  const items = list.slice(start, start + CONFIG.PAGE_SIZE);

  const base = { q, cat, sub, brand, sort };
  const active = [];
  if (q) active.push(`<a class="chip chip--remove" href="${esc(catalogLink({ ...base, q: '' }))}">Поиск: ${esc(q)}</a>`);
  if (brand) active.push(`<a class="chip chip--remove" href="${esc(catalogLink({ ...base, brand: '' }))}">Бренд: ${esc(brand)}</a>`);
  if (sub) active.push(`<a class="chip chip--remove" href="${esc(catalogLink({ ...base, sub: '' }))}">${esc(sub)}</a>`);
  if (active.length > 1 || (active.length && cat)) active.push(`<a class="chip" href="${esc(catalogLink())}">Сбросить всё</a>`);

  const html = `
    <section class="container catalog" id="catalogTop">
      ${breadcrumbs(crumbs.map((c, i) => (i === crumbs.length - 1 ? { label: c.label } : c)))}
      <div class="catalog__head">
        <h1>${esc(title)}</h1>
        <span class="muted">${total} ${plural(total, 'товар', 'товара', 'товаров')}</span>
        ${state.source === 'demo' ? `<span class="demo-note" title="${esc(state.sourceReason)}">( демо-ассортимент — подключите Google Таблицу в CONFIG )</span>` : ''}
      </div>
      ${cat ? renderSubcats(cat, sub, { q }) : ''}
      <div class="catalog__layout">
        ${renderSidebar(cat, sub)}
        <div class="catalog__main">
          <div class="toolbar">
            <button class="btn btn--light btn--sm only-mobile" type="button" data-action="open-menu" data-focus="categories">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h16"/></svg>
              Категории${cat ? `: ${esc(cat)}` : ''}
            </button>
            <label class="select"><span class="select__label">Бренд</span>
              <select data-change="brand" aria-label="Фильтр по бренду">
                <option value="">Все бренды (${brands.length})</option>
                ${brands.map((b) => `<option value="${esc(b)}" ${b === brand ? 'selected' : ''}>${esc(b)}</option>`).join('')}
              </select>
            </label>
            <label class="select"><span class="select__label">Сортировка</span>
              <select data-change="sort" aria-label="Сортировка">
                ${SORTS.map(([k, l]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </label>
            ${active.length ? `<div class="active-filters">${active.join('')}</div>` : ''}
          </div>
          ${items.length ? `<div class="grid">${items.map(productCard).join('')}</div>` : `
            <div class="empty">
              <h3>Ничего не найдено</h3>
              <p class="muted">${q ? 'Попробуйте изменить запрос или поискать по бренду / артикулу.' : 'В этом разделе товары скоро появятся.'}</p>
              <a class="btn btn--dark btn--sm" href="${esc(catalogLink())}">Смотреть весь каталог</a>
            </div>`}
          ${renderPagination(page, pages, total, start + 1, start + items.length)}
        </div>
      </div>
    </section>`;
  return { html, title };
}

/* ==========================================================================
   15. Контакты, футер, шапка
   ========================================================================== */
const waLink = (text = '') => `https://wa.me/${CONFIG.WHATSAPP_PHONE}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
const mapLink = (addr) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;

function contactsBlock() {
  return `
    <div class="contacts">
      <div class="contact-card">
        <h3>${esc(CONFIG.SHOP_NAME)}</h3>
        <div class="contact-line"><small>WhatsApp / телефон</small><a href="${esc(waLink())}" target="_blank" rel="noopener">${esc(phoneDisplay())}</a></div>
        ${CONFIG.WORK_HOURS ? `<div class="contact-line"><small>Режим работы</small><span>${esc(CONFIG.WORK_HOURS)}</span></div>` : ''}
        <div class="contact-line"><small>Как заказать</small><span>Соберите корзину на сайте и отправьте заказ — он придёт нам в WhatsApp, менеджер подтвердит наличие и время выдачи.</span></div>
        <a class="btn wa-btn" href="${esc(waLink(`Здравствуйте! Пишу с сайта ${CONFIG.SHOP_NAME}.`))}" target="_blank" rel="noopener">Написать в WhatsApp</a>
      </div>
      <div class="address-list">
        ${CONFIG.ADDRESSES.map((a, i) => `
          <div class="address">
            <span class="address__num">0${i + 1}</span>
            <span>${esc(a)}</span>
            <a href="${esc(mapLink(a))}" target="_blank" rel="noopener">Открыть на карте ↗</a>
          </div>`).join('')}
      </div>
    </div>`;
}

function renderContactsPage() {
  return `
    <section class="container">
      ${breadcrumbs([{ label: 'Главная', href: '#/' }, { label: 'Контакты' }])}
      <div class="catalog__head"><h1>Контакты и адреса</h1></div>
      ${contactsBlock()}
      <div class="mission">
        <span class="section-label">( доставка и самовывоз )</span>
        <p class="mission__text">Заберите заказ в любой из наших точек или оформите доставку по городу. Стоимость и время доставки менеджер подтвердит в WhatsApp после получения заказа.</p>
      </div>
    </section>`;
}

function renderTopbar() {
  $('#topbar').innerHTML = `
    <div class="container topbar__row">
      ${CONFIG.ADDRESSES[0] ? `<a class="topbar__item" href="#/contacts">📍 ${esc(CONFIG.ADDRESSES[0])}${CONFIG.ADDRESSES.length > 1 ? ` и ещё ${CONFIG.ADDRESSES.length - 1}` : ''}</a>` : ''}
      ${CONFIG.WORK_HOURS ? `<span class="topbar__item">${esc(CONFIG.WORK_HOURS)}</span>` : ''}
      <span class="topbar__spacer"></span>
      <a class="topbar__item" href="${esc(waLink())}" target="_blank" rel="noopener">WhatsApp: ${esc(phoneDisplay())}</a>
    </div>`;
}

function renderLogo() {
  $('#logo').innerHTML = `${esc(CONFIG.SHOP_NAME)}<sup>®</sup>`;
}

function renderFooter() {
  const year = new Date().getFullYear();
  $('#footer').innerHTML = `
    <div class="container">
      <div class="footer__grid">
        <div>
          <div class="footer__logo">${esc(CONFIG.SHOP_NAME)}</div>
          <p class="footer__about">Мультибрендовый магазин косметики: уход, макияж, ароматы и подарки. Заказ через WhatsApp, самовывоз и доставка.</p>
        </div>
        <div>
          <h4>( каталог )</h4>
          <ul>${state.categories.slice(0, 7).map((c) => `<li><a href="${esc(catalogLink({ cat: c }))}">${esc(c)}</a></li>`).join('')}
            <li><a href="${esc(catalogLink())}">Все товары →</a></li></ul>
        </div>
        <div>
          <h4>( контакты )</h4>
          <ul>
            <li><a href="${esc(waLink())}" target="_blank" rel="noopener">WhatsApp: ${esc(phoneDisplay())}</a></li>
            ${CONFIG.WORK_HOURS ? `<li>${esc(CONFIG.WORK_HOURS)}</li>` : ''}
            <li><a href="#/contacts">Контакты и доставка</a></li>
            <li><a href="#/account">Личный кабинет</a></li>
          </ul>
        </div>
        <div>
          <h4>( адреса )</h4>
          <ul>${CONFIG.ADDRESSES.map((a) => `<li><a href="${esc(mapLink(a))}" target="_blank" rel="noopener">${esc(a)}</a></li>`).join('')}</ul>
        </div>
      </div>
      <div class="footer__bottom">
        <span>© ${year} ${esc(CONFIG.SHOP_NAME)}. Все права защищены.</span>
        <span>Цены указаны в валюте: ${esc(CONFIG.CURRENCY)}</span>
      </div>
    </div>`;
}

function renderAuthArea() {
  const u = state.user;
  $('#authArea').innerHTML = u
    ? `<a class="user-chip" href="#/account" title="Личный кабинет"><span class="avatar">${esc(u.name.charAt(0))}</span><span class="user-chip__name">${esc(u.name)}</span></a>
       <button class="btn btn--ghost btn--sm btn--logout" type="button" data-action="logout">Выйти</button>`
    : `<button class="btn btn--outline btn--sm btn--login" type="button" data-action="open-auth" data-tab="login">Войти</button>
       <button class="btn btn--dark btn--sm btn--register" type="button" data-action="open-auth" data-tab="register">Регистрация</button>`;
}

function renderMegaMenu() {
  const cats = state.categories;
  // Примерная высота блока в px: заголовок раздела + строки подкатегорий + отступ
  const weight = (c) => 36 + (state.subcats[c] || []).length * 25 + 2;

  // Раскладываем разделы по 3 колонкам, чтобы высота была почти одинаковой:
  // самые высокие — первыми, каждый кладём в самую короткую колонку,
  // внутри колонки сохраняем исходный порядок категорий.
  const columns = [[], [], []];
  const heights = [0, 0, 0];
  cats
    .map((c, i) => ({ c, i, w: weight(c) }))
    .sort((a, b) => b.w - a.w || a.i - b.i)
    .forEach((item) => {
      const k = heights.indexOf(Math.min(...heights));
      columns[k].push(item);
      heights[k] += item.w;
    });
  columns.forEach((col, k) => { columns[k] = col.sort((a, b) => a.i - b.i).map((x) => x.c); });

  const group = (c) => {
    const subs = state.subcats[c] || [];
    return `
      <div class="mega__group">
        <a class="mega__cat" href="${esc(catalogLink({ cat: c }))}">${esc(c)} <span>${state.catCount.get(c) || 0}</span></a>
        ${subs.length ? `<div class="mega__subs">${subs.map((s) => `<a class="mega__sub" href="${esc(catalogLink({ cat: c, sub: s }))}">${esc(s)}</a>`).join('')}</div>` : ''}
      </div>`;
  };
  $('#megaMenu').innerHTML = `
    <div class="mega__all"><span class="section-label">( ${cats.length} разделов )</span><a class="link-arrow" href="${esc(catalogLink())}">Весь каталог · ${state.products.length}</a></div>
    <div class="mega__cols">${columns.map((col) => `<div class="mega__col">${col.map(group).join('')}</div>`).join('')}</div>`;
}

function renderMenuDrawer() {
  const u = state.user;
  const cats = state.categories.map((c, i) => {
    const subs = state.subcats[c] || [];
    return `
      <div class="acc">
        <div class="acc__row">
          <a href="${esc(catalogLink({ cat: c }))}">${esc(c)} <span>${state.catCount.get(c) || 0}</span></a>
          ${subs.length ? `<button class="acc__toggle" type="button" data-action="toggle-acc" aria-expanded="false" aria-controls="acc-${i}" aria-label="Подкатегории: ${esc(c)}">+</button>` : ''}
        </div>
        ${subs.length ? `<div class="acc__panel" id="acc-${i}">${subs.map((s) => `<a href="${esc(catalogLink({ cat: c, sub: s }))}">${esc(s)}</a>`).join('')}</div>` : ''}
      </div>`;
  }).join('');

  $('#menuDrawer').innerHTML = `
    <div class="drawer__head">
      <a class="logo" href="#/">${esc(CONFIG.SHOP_NAME)}</a>
      <button class="icon-btn" type="button" data-action="close-all" aria-label="Закрыть меню">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>
    <div class="drawer__body">
      <div class="menu-section">
        ${u ? `
          <div class="menu-user">
            <span class="avatar">${esc(u.name.charAt(0))}</span>
            <div class="menu-user__info"><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div>
          </div>
          <div class="menu-auth" style="margin-top:12px">
            <a class="btn btn--dark btn--sm" href="#/account">Кабинет</a>
            <button class="btn btn--outline btn--sm" type="button" data-action="logout">Выйти</button>
          </div>` : `
          <div class="menu-auth">
            <button class="btn btn--outline btn--sm" type="button" data-action="open-auth" data-tab="login">Войти</button>
            <button class="btn btn--dark btn--sm" type="button" data-action="open-auth" data-tab="register">Регистрация</button>
          </div>`}
      </div>
      <div class="menu-section">
        <a class="menu-link" href="#/">Главная</a>
        <a class="menu-link" href="${esc(catalogLink())}">Весь каталог</a>
        <a class="menu-link" href="${esc(catalogLink({ sort: 'sale' }))}">Акции и скидки</a>
        <a class="menu-link" href="#/contacts">Контакты и адреса</a>
      </div>
      <div class="menu-section" id="menuCategories">
        <div class="menu-section__title">( категории )</div>
        ${cats}
      </div>
      <div class="menu-section">
        <div class="menu-section__title">( контакты )</div>
        <a class="menu-link" href="${esc(waLink())}" target="_blank" rel="noopener">WhatsApp: ${esc(phoneDisplay())}</a>
        ${CONFIG.ADDRESSES.map((a) => `<p class="small muted" style="padding:4px 0">${esc(a)}</p>`).join('')}
      </div>
    </div>`;
}

/* ==========================================================================
   16. Корзина (боковая панель)
   ========================================================================== */
function updateCartUI() {
  const { items, count, sum } = cartTotals();
  $('#cartCount').textContent = count;
  $('#cartSum').textContent = money(sum);

  // Кнопки «В корзину» на текущей странице
  $$('[data-action="add-to-cart"]').forEach((btn) => {
    const q = cartQty(btn.dataset.id);
    btn.classList.toggle('is-added', q > 0);
    btn.textContent = q ? `В корзине · ${q}` : 'В корзину';
  });

  const body = $('#cartBody');
  const foot = $('#cartFoot');
  if (state.loading) {
    body.innerHTML = '<p class="muted">Загружаем товары…</p>';
    foot.innerHTML = '';
    return;
  }
  if (!items.length) {
    body.innerHTML = `
      <div class="cart-empty">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>
        <b style="color:var(--ink)">Корзина пуста</b>
        <span>Добавьте товары из каталога — они сохранятся, даже если закрыть вкладку.</span>
        <a class="btn btn--dark btn--sm" href="${esc(catalogLink())}">Перейти в каталог</a>
      </div>`;
    foot.innerHTML = '';
    return;
  }
  body.innerHTML = items.map(({ product: p, qty }) => `
    <div class="cart-item">
      <div class="cart-item__img" data-action="open-product" data-id="${esc(p.id)}">${productImg(p)}</div>
      <div>
        ${p.brand ? `<div class="cart-item__brand">${esc(p.brand)}</div>` : ''}
        <div class="cart-item__name" data-action="open-product" data-id="${esc(p.id)}">${esc(p.name)}</div>
        <div class="cart-item__meta">${[p.volume, `арт. ${p.id}`, `${money(p.price)} / шт.`].filter(Boolean).map(esc).join(' · ')}</div>
        <div class="cart-item__row">
          <div class="qty" aria-label="Количество">
            <button type="button" data-action="cart-dec" data-id="${esc(p.id)}" aria-label="Уменьшить">−</button>
            <span>${qty}</span>
            <button type="button" data-action="cart-inc" data-id="${esc(p.id)}" aria-label="Увеличить">+</button>
          </div>
          <b>${money(p.price * qty)}</b>
        </div>
        <button class="cart-item__remove" type="button" data-action="cart-remove" data-id="${esc(p.id)}">Удалить</button>
      </div>
    </div>`).join('');
  foot.innerHTML = `
    <div class="cart-total"><span>${count} ${plural(count, 'товар', 'товара', 'товаров')} на сумму</span><b>${money(sum)}</b></div>
    <button class="btn btn--dark btn--block" type="button" data-action="open-checkout">Оформить заказ</button>
    <button class="btn btn--ghost btn--sm" type="button" data-action="cart-clear">Очистить корзину</button>`;
}

/* ==========================================================================
   17. Модальные окна и панели
   ========================================================================== */
let lastFocus = null;

function lockScroll() { document.body.classList.add('no-scroll'); }
function unlockScroll() {
  if (!$('.drawer.is-open') && !$('#modal').classList.contains('is-open')) document.body.classList.remove('no-scroll');
}

function openModal(html, size = '') {
  lastFocus = document.activeElement;
  const modal = $('#modal');
  $('#modalBody').innerHTML = html;
  modal.className = `modal is-open ${size ? `modal--${size}` : ''}`;
  modal.setAttribute('aria-hidden', 'false');
  $('.modal__dialog', modal).scrollTop = 0;
  lockScroll();
  setTimeout(() => {
    const f = $('[autofocus]', modal) || $('.modal__close', modal);
    if (f) f.focus({ preventScroll: true });
  }, 60);
}

function closeModal() {
  const modal = $('#modal');
  if (!modal.classList.contains('is-open')) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  state.modalProductId = null;
  unlockScroll();
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
}

function openDrawer(id) {
  closeMega();
  $$('.drawer.is-open').forEach((d) => { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); });
  const d = $(`#${id}`);
  d.classList.add('is-open');
  d.setAttribute('aria-hidden', 'false');
  $('#overlay').classList.add('is-open');
  lockScroll();
}

function closeDrawers() {
  $$('.drawer.is-open').forEach((d) => { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); });
  $('#overlay').classList.remove('is-open');
  unlockScroll();
}

function openMega() {
  $('#megaMenu').classList.add('is-open');
  $('#megaBackdrop').classList.add('is-open');
  $('[data-action="toggle-mega"]').setAttribute('aria-expanded', 'true');
}
function closeMega() {
  $('#megaMenu').classList.remove('is-open');
  $('#megaBackdrop').classList.remove('is-open');
  $('[data-action="toggle-mega"]').setAttribute('aria-expanded', 'false');
}

function closeAll() {
  closeMega();
  closeDrawers();
  closeModal();
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-visible'), 2400);
}

/* ---------- Карточка товара ---------- */
function openProduct(id) {
  const p = state.byId.get(id);
  if (!p) return;
  state.modalProductId = id;
  state.modalQty = 1;
  const disc = discountPercent(p);
  const inCart = cartQty(id);
  openModal(`
    <div class="pm">
      <div class="pm__media">${disc ? `<span class="badge-sale">−${disc}%</span>` : ''}${productImg(p, '', true)}</div>
      <div class="pm__info">
        <div class="pm__tags">
          <a class="tag" href="${esc(catalogLink({ cat: p.category }))}">${catTag(p.category)}</a>
          ${p.subcategory ? `<a class="tag" href="${esc(catalogLink({ cat: p.category, sub: p.subcategory }))}">${catTag(p.subcategory)}</a>` : ''}
        </div>
        ${p.brand ? `<div class="pm__brand">${esc(p.brand)}</div>` : ''}
        <h2 class="pm__name">${esc(p.name)}</h2>
        <div class="pm__price">
          <span class="price ${disc ? 'price--sale' : ''}">${money(p.price)}</span>
          ${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ''}
          ${disc ? `<span class="badge-sale">Экономия ${money(p.oldPrice - p.price)}</span>` : ''}
        </div>
        <dl class="pm__specs">
          ${p.brand ? `<dt>Бренд</dt><dd><a href="${esc(catalogLink({ brand: p.brand, cat: p.category }))}">${esc(p.brand)}</a></dd>` : ''}
          ${p.volume ? `<dt>Объём</dt><dd>${esc(p.volume)}</dd>` : ''}
          <dt>Артикул</dt><dd>${esc(p.id)}</dd>
          <dt>Раздел</dt><dd>${esc(p.category)}${p.subcategory ? ` / ${esc(p.subcategory)}` : ''}</dd>
        </dl>
        <p class="pm__desc">${esc(p.description)}</p>
        <div class="pm__buy">
          <div class="qty qty--lg">
            <button type="button" data-action="pm-dec" aria-label="Уменьшить">−</button>
            <span id="pmQty">1</span>
            <button type="button" data-action="pm-inc" aria-label="Увеличить">+</button>
          </div>
          <button class="btn btn--dark" type="button" data-action="pm-add" data-id="${esc(p.id)}">Добавить в корзину</button>
        </div>
        <p class="small muted" id="pmInCart">${inCart ? `Уже в корзине: ${inCart} шт.` : 'Заказ оформляется через WhatsApp — менеджер подтвердит наличие.'}</p>
      </div>
    </div>`);
}

/* ---------- Вход и регистрация ---------- */
function openAuth(tab = 'login') {
  const reg = tab === 'register';
  openModal(`
    <div class="tabs" role="tablist">
      <button type="button" role="tab" class="${!reg ? 'is-active' : ''}" data-action="auth-tab" data-tab="login" aria-selected="${!reg}">Вход</button>
      <button type="button" role="tab" class="${reg ? 'is-active' : ''}" data-action="auth-tab" data-tab="register" aria-selected="${reg}">Регистрация</button>
    </div>
    ${reg ? `
    <form class="form" id="registerForm" novalidate>
      <h2>Создать аккаунт</h2>
      <div class="field"><label for="regName">Имя</label><input id="regName" name="name" autocomplete="name" required autofocus></div>
      <div class="field"><label for="regEmail">Почта (Email)</label><input id="regEmail" name="email" type="email" autocomplete="email" required placeholder="name@mail.com"></div>
      <div class="field"><label for="regPass">Пароль</label><input id="regPass" name="password" type="password" autocomplete="new-password" required minlength="6"><span class="field__hint">Минимум 6 символов</span></div>
      <div class="form-error" role="alert"></div>
      <button class="btn btn--dark btn--block" type="submit">Зарегистрироваться</button>
      ${storageNote()}
    </form>` : `
    <form class="form" id="loginForm" novalidate>
      <h2>Вход в аккаунт</h2>
      <div class="field"><label for="logEmail">Почта (Email)</label><input id="logEmail" name="email" type="email" autocomplete="email" required autofocus placeholder="name@mail.com"></div>
      <div class="field"><label for="logPass">Пароль</label><input id="logPass" name="password" type="password" autocomplete="current-password" required></div>
      <div class="form-error" role="alert"></div>
      <button class="btn btn--dark btn--block" type="submit">Войти</button>
      <p class="small muted" style="text-align:center">Нет аккаунта? <a href="#" data-action="auth-tab" data-tab="register" style="text-decoration:underline">Зарегистрироваться</a></p>
      ${storageNote()}
    </form>`}`, 'narrow');
}

function storageNote() {
  return `<p class="form-note"><span aria-hidden="true">🔒</span><span>Сейчас данные аккаунта хранятся только в этом браузере (localStorage), пароль — в виде хеша SHA-256. Для синхронизации между разными устройствами подключается облачная база данных.</span></p>`;
}

async function submitAuth(form, kind) {
  const err = $('.form-error', form);
  const btn = $('button[type="submit"]', form);
  err.textContent = '';
  btn.disabled = true;
  const data = Object.fromEntries(new FormData(form));
  try {
    const user = kind === 'register' ? await authService.register(data) : await authService.login(data);
    state.user = user;
    onAuthChanged();
    closeModal();
    toast(kind === 'register' ? `Аккаунт создан. Добро пожаловать, ${user.name}!` : `С возвращением, ${user.name}!`);
  } catch (e) {
    err.textContent = e.message || 'Что-то пошло не так';
  } finally {
    btn.disabled = false;
  }
}

async function logout() {
  await authService.logout();
  state.user = null;
  onAuthChanged();
  closeAll();
  toast('Вы вышли из аккаунта');
}

function onAuthChanged() {
  renderAuthArea();
  renderMenuDrawer();
  if (parseHash().path === '/account') renderRoute(parseHash());
}

/* ---------- Оформление заказа ---------- */
function openCheckout() {
  const { items, sum, count } = cartTotals();
  if (!items.length) { toast('Корзина пуста'); return; }
  closeDrawers();
  const draft = storage.get(STORAGE_KEYS.CHECKOUT, {});
  const u = state.user;
  const name = u ? u.name : (draft.name || '');
  const contact = u ? u.email : (draft.contact || '');
  const method = draft.method === 'delivery' ? 'delivery' : 'pickup';

  openModal(`
    <div class="checkout">
      <form class="form" id="checkoutForm" novalidate>
        <h2>Оформление заказа</h2>
        <div class="form-row">
          <div class="field"><label for="coName">Ваше имя *</label><input id="coName" name="name" autocomplete="name" value="${esc(name)}" required></div>
          <div class="field"><label for="coContact">Телефон или email *</label><input id="coContact" name="contact" autocomplete="email" value="${esc(contact)}" required placeholder="+996 … или name@mail.com"></div>
        </div>
        ${u ? '<p class="field__hint">Имя и почта подставлены из вашего аккаунта — можно изменить.</p>' : '<p class="field__hint">Войдите в аккаунт, чтобы данные подставлялись автоматически, а заказы сохранялись в истории.</p>'}
        <div class="field">
          <span class="field__label">Способ получения</span>
          <div class="segmented">
            <input type="radio" id="mPickup" name="method" value="pickup" ${method === 'pickup' ? 'checked' : ''}><label for="mPickup">Самовывоз</label>
            <input type="radio" id="mDelivery" name="method" value="delivery" ${method === 'delivery' ? 'checked' : ''}><label for="mDelivery">Доставка</label>
          </div>
        </div>
        <div class="field" id="pickupField" ${method === 'delivery' ? 'hidden' : ''}>
          <label for="coPickup">Точка самовывоза</label>
          <select id="coPickup" name="pickup">${CONFIG.ADDRESSES.map((a) => `<option ${a === draft.pickup ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
        </div>
        <div class="field" id="deliveryField" ${method === 'pickup' ? 'hidden' : ''}>
          <label for="coAddress">Адрес доставки *</label>
          <input id="coAddress" name="address" autocomplete="street-address" value="${esc(draft.address || '')}" placeholder="Город, улица, дом, квартира">
        </div>
        <div class="field"><label for="coComment">Комментарий</label><textarea id="coComment" name="comment" placeholder="Удобное время, пожелания, вопрос по товару"></textarea></div>
        <div class="form-error" role="alert"></div>
        <button class="btn btn--dark btn--block wa-btn" type="submit">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>
          Отправить заказ в WhatsApp
        </button>
        <p class="small muted">Откроется WhatsApp с готовым сообщением — останется только нажать «Отправить». Менеджер подтвердит наличие и время.</p>
      </form>
      <aside class="summary">
        <h3>Ваш заказ · ${count} ${plural(count, 'товар', 'товара', 'товаров')}</h3>
        <div class="summary__list">
          ${items.map(({ product: p, qty }) => `
            <div class="summary__item"><span>${esc(p.brand ? `${p.brand} — ` : '')}${esc(p.name)}${p.volume ? `, ${esc(p.volume)}` : ''} × ${qty}</span><span>${money(p.price * qty)}</span></div>`).join('')}
        </div>
        <div class="summary__total"><span>Итого</span><b>${money(sum)}</b></div>
      </aside>
    </div>`);
}

function toggleCheckoutMethod(form) {
  const method = new FormData(form).get('method');
  $('#pickupField', form).hidden = method !== 'pickup';
  $('#deliveryField', form).hidden = method !== 'delivery';
}

function setFieldError(input, message) {
  const field = input.closest('.field');
  field.classList.toggle('has-error', !!message);
  let el = $('.field__error', field);
  if (!el) { el = document.createElement('span'); el.className = 'field__error'; field.appendChild(el); }
  el.textContent = message || '';
}

function buildWhatsAppMessage(order) {
  const lines = [
    `Здравствуйте! Новый заказ с сайта «${CONFIG.SHOP_NAME}».`,
    '',
    `Заказ № ${order.number}`,
    `Имя: ${order.customer.name}`,
    `Контакт: ${order.customer.contact}`,
    order.delivery.method === 'pickup'
      ? `Получение: самовывоз — ${order.delivery.address}`
      : `Получение: доставка — ${order.delivery.address}`,
  ];
  if (order.comment) lines.push(`Комментарий: ${order.comment}`);
  lines.push('', 'Состав заказа:');
  order.items.forEach((it, i) => {
    const title = [it.brand, it.name].filter(Boolean).join(' — ');
    lines.push(`${i + 1}. ${title}${it.volume ? `, ${it.volume}` : ''} (арт. ${it.id})`);
    lines.push(`   ${it.qty} × ${moneyPlain(it.price)} = ${moneyPlain(it.qty * it.price)}`);
  });
  lines.push('', `Товаров: ${order.count} шт.`, `ИТОГО: ${moneyPlain(order.total)}`);
  return lines.join('\n');
}

async function submitCheckout(form) {
  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim();
  const contact = String(fd.get('contact') || '').trim();
  const method = fd.get('method') === 'delivery' ? 'delivery' : 'pickup';
  const pickup = String(fd.get('pickup') || '').trim();
  const address = String(fd.get('address') || '').trim();
  const comment = String(fd.get('comment') || '').trim();
  const err = $('.form-error', form);
  err.textContent = '';

  const nameInput = $('#coName', form);
  const contactInput = $('#coContact', form);
  const addrInput = $('#coAddress', form);
  let ok = true;
  setFieldError(nameInput, name ? '' : 'Укажите имя');
  if (!name) ok = false;
  const digits = contact.replace(/\D/g, '');
  const contactOk = contact.includes('@') ? isValidEmail(normalizeEmail(contact)) : digits.length >= 7;
  setFieldError(contactInput, contactOk ? '' : 'Укажите телефон (от 7 цифр) или корректный email');
  if (!contactOk) ok = false;
  if (method === 'delivery') {
    setFieldError(addrInput, address.length >= 5 ? '' : 'Укажите адрес доставки');
    if (address.length < 5) ok = false;
  } else {
    setFieldError(addrInput, '');
  }
  if (!ok) { err.textContent = 'Проверьте выделенные поля'; return; }

  const { items, sum, count } = cartTotals();
  if (!items.length) { err.textContent = 'Корзина пуста'; return; }

  const order = {
    id: `o_${randomId(6)}`,
    number: `${Date.now().toString().slice(-6)}`,
    createdAt: new Date().toISOString(),
    userId: state.user ? state.user.id : null,
    customer: { name, contact },
    delivery: { method, address: method === 'pickup' ? (pickup || CONFIG.ADDRESSES[0] || '') : address },
    comment,
    items: items.map(({ product: p, qty }) => ({ id: p.id, brand: p.brand, name: p.name, volume: p.volume, price: p.price, qty })),
    count,
    total: sum,
    currency: CONFIG.CURRENCY,
    channel: 'whatsapp',
    status: 'Отправлен в WhatsApp',
  };
  const url = waLink(buildWhatsAppMessage(order));

  // Открываем WhatsApp сразу (в рамках клика пользователя — без блокировки всплывающих окон)
  window.open(url, '_blank', 'noopener');

  storage.set(STORAGE_KEYS.CHECKOUT, { name, contact, method, pickup, address });
  try {
    await orderService.create(order);
  } catch (e) {
    console.warn('Не удалось сохранить заказ', e);
  }
  clearCart();
  openModal(`
    <div class="success">
      <div class="success__icon"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></div>
      <h2>Заказ № ${esc(order.number)} сформирован</h2>
      <p class="muted">Мы открыли WhatsApp с текстом заказа — отправьте сообщение, и менеджер свяжется с вами. Если окно не открылось, нажмите кнопку ниже.</p>
      <a class="btn wa-btn" href="${esc(url)}" target="_blank" rel="noopener">Открыть WhatsApp</a>
      ${state.user ? '<a class="btn btn--outline btn--sm" href="#/account">История заказов</a>' : '<p class="small muted">Зарегистрируйтесь, чтобы заказы сохранялись в личном кабинете.</p>'}
      <button class="btn btn--ghost btn--sm" type="button" data-action="close-modal">Продолжить покупки</button>
    </div>`, 'narrow');
}

/* ==========================================================================
   18. Личный кабинет
   ========================================================================== */
function renderAccount() {
  const crumbs = breadcrumbs([{ label: 'Главная', href: '#/' }, { label: 'Личный кабинет' }]);
  const u = state.user;
  if (!u) {
    return `
      <section class="container">
        ${crumbs}
        <div class="guest-box">
          <span class="tag">( личный кабинет )</span>
          <h1>Войдите в аккаунт</h1>
          <p class="muted">В кабинете хранятся ваши данные и история заказов, а при оформлении заказа имя и почта подставляются автоматически.</p>
          <div class="hero__cta" style="justify-content:center">
            <button class="btn btn--outline" type="button" data-action="open-auth" data-tab="login">Войти</button>
            <button class="btn btn--dark" type="button" data-action="open-auth" data-tab="register">Регистрация</button>
          </div>
          ${storageNote()}
        </div>
      </section>`;
  }
  return `
    <section class="container">
      ${crumbs}
      <div class="catalog__head"><h1>Личный кабинет</h1></div>
      <div class="account">
        <aside class="account__card">
          <span class="avatar avatar--lg">${esc(u.name.charAt(0))}</span>
          <h2>${esc(u.name)}</h2>
          <dl class="account__dl">
            <div><dt>Имя</dt><dd>${esc(u.name)}</dd></div>
            <div><dt>Почта</dt><dd>${esc(u.email)}</dd></div>
            <div><dt>Аккаунт создан</dt><dd>${esc(formatDate(u.createdAt))}</dd></div>
          </dl>
          <button class="btn btn--outline btn--block" type="button" data-action="logout">Выйти</button>
          ${storageNote()}
        </aside>
        <div>
          ${sectionHead('история', 'Мои заказы')}
          <div class="orders" id="ordersList"><div class="sk-card skeleton" style="height:140px"></div></div>
        </div>
      </div>
    </section>`;
}

async function loadAccountOrders() {
  const box = $('#ordersList');
  if (!box || !state.user) return;
  const orders = await orderService.listByUser(state.user.id);
  if (!$('#ordersList')) return;
  if (!orders.length) {
    box.innerHTML = `
      <div class="empty">
        <h3>Заказов пока нет</h3>
        <p class="muted">Оформленные на этом устройстве заказы появятся здесь.</p>
        <a class="btn btn--dark btn--sm" href="${esc(catalogLink())}">Перейти в каталог</a>
      </div>`;
    return;
  }
  box.innerHTML = orders.map((o) => `
    <article class="order">
      <div class="order__head">
        <div><b>Заказ № ${esc(o.number)}</b><div class="small muted">${esc(formatDate(o.createdAt))}</div></div>
        <span class="order__status">${esc(o.status || 'Отправлен')}</span>
      </div>
      <div class="order__items">
        ${o.items.map((it) => `<div class="order__item"><span>${esc([it.brand, it.name].filter(Boolean).join(' — '))}${it.volume ? `, ${esc(it.volume)}` : ''} × ${it.qty}</span><span>${money(it.price * it.qty)}</span></div>`).join('')}
      </div>
      <div class="order__foot">
        <span class="muted">${o.delivery.method === 'pickup' ? 'Самовывоз' : 'Доставка'}: ${esc(o.delivery.address)}</span>
        <span>Итого: <b>${money(o.total)}</b></span>
        <button class="btn btn--light btn--sm" type="button" data-action="reorder" data-id="${esc(o.id)}">Повторить заказ</button>
      </div>
    </article>`).join('');
}

async function reorder(orderId) {
  const orders = state.user ? await orderService.listByUser(state.user.id) : [];
  const order = orders.find((o) => o.id === orderId);
  if (!order) return;
  let added = 0;
  order.items.forEach((it) => {
    if (!state.byId.has(it.id)) return;
    const item = state.cart.find((i) => i.id === it.id);
    if (item) item.qty = Math.min(99, item.qty + it.qty);
    else state.cart.push({ id: it.id, qty: it.qty });
    added++;
  });
  saveCart();
  updateCartUI();
  if (added) openDrawer('cartDrawer');
  toast(added ? 'Товары добавлены в корзину' : 'Этих товаров сейчас нет в наличии');
}

/* ==========================================================================
   19. Обработчики событий
   ========================================================================== */
function bindEvents() {
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.cat-menu')) closeMega();

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { action, id } = el.dataset;

    switch (action) {
      case 'open-product':
        if (state.modalProductId === id) return;
        openProduct(id);
        break;
      case 'add-to-cart':
        e.preventDefault();
        addToCart(id, 1);
        break;
      case 'pm-inc':
      case 'pm-dec':
        state.modalQty = Math.max(1, Math.min(99, state.modalQty + (action === 'pm-inc' ? 1 : -1)));
        $('#pmQty').textContent = state.modalQty;
        break;
      case 'pm-add': {
        addToCart(id, state.modalQty);
        const info = $('#pmInCart');
        if (info) info.textContent = `Уже в корзине: ${cartQty(id)} шт.`;
        break;
      }
      case 'cart-inc': setCartQty(id, cartQty(id) + 1); break;
      case 'cart-dec': setCartQty(id, cartQty(id) - 1); break;
      case 'cart-remove': setCartQty(id, 0); break;
      case 'cart-clear': clearCart(); break;
      case 'open-cart': closeModal(); openDrawer('cartDrawer'); break;
      case 'open-menu':
        closeModal();
        openDrawer('menuDrawer');
        if (el.dataset.focus === 'categories') {
          const sec = $('#menuCategories');
          if (sec) setTimeout(() => sec.scrollIntoView({ block: 'start' }), 50);
        }
        break;
      case 'toggle-mega':
        if ($('#megaMenu').classList.contains('is-open')) closeMega(); else openMega();
        break;
      case 'toggle-acc': {
        const panel = document.getElementById(el.getAttribute('aria-controls'));
        const open = el.getAttribute('aria-expanded') !== 'true';
        el.setAttribute('aria-expanded', String(open));
        if (panel) panel.classList.toggle('is-open', open);
        break;
      }
      case 'close-all': closeAll(); break;
      case 'close-modal': closeModal(); break;
      case 'open-checkout': openCheckout(); break;
      case 'open-auth':
        e.preventDefault();
        closeDrawers();
        openAuth(el.dataset.tab);
        break;
      case 'auth-tab':
        e.preventDefault();
        openAuth(el.dataset.tab);
        break;
      case 'logout': logout(); break;
      case 'page': {
        const route = parseHash();
        navigate(catalogLink({ ...route.params, page: el.dataset.page }));
        break;
      }
      case 'reorder': reorder(id); break;
      default:
    }
  });

  // Клик по фону модального окна
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

  // Enter на карточке товара
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeAll(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card[data-action="open-product"]')) {
      e.preventDefault();
      openProduct(e.target.dataset.id);
    }
  });

  // Фильтры каталога
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.change === 'brand' || el.dataset.change === 'sort') {
      const route = parseHash();
      navigate(catalogLink({ ...route.params, [el.dataset.change]: el.value, page: 1 }));
    }
    if (el.name === 'method' && el.form && el.form.id === 'checkoutForm') toggleCheckoutMethod(el.form);
  });

  // Формы
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form.id === 'loginForm') { e.preventDefault(); submitAuth(form, 'login'); }
    if (form.id === 'registerForm') { e.preventDefault(); submitAuth(form, 'register'); }
    if (form.id === 'checkoutForm') { e.preventDefault(); submitCheckout(form); }
  });

  // Поиск в шапке
  const input = $('#searchInput');
  const runSearch = () => {
    const q = input.value.trim();
    const route = parseHash();
    const onCatalog = route.path === '/catalog';
    if (!q && !(onCatalog && route.params.q)) return;
    // Поиск идёт по всему каталогу; сортировка сохраняется
    const params = { q, sort: onCatalog ? route.params.sort : '' };
    navigate(catalogLink(params), { replace: onCatalog });
  };
  input.addEventListener('input', debounce(runSearch, 350));
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch();
    if (window.matchMedia('(max-width: 760px)').matches) input.blur();
  });

  // Заглушка, если картинка из таблицы не загрузилась
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.failed || !img.dataset.pid) return;
    const p = state.byId.get(img.dataset.pid);
    if (!p) return;
    img.dataset.failed = '1';
    img.src = placeholderImage(p);
  }, true);

  window.addEventListener('hashchange', handleRoute);

  // Синхронизация корзины/сессии между вкладками
  window.addEventListener('storage', async (e) => {
    if (e.key === STORAGE_KEYS.CART) {
      state.cart = storage.get(STORAGE_KEYS.CART, []);
      updateCartUI();
    }
    if (e.key === STORAGE_KEYS.SESSION) {
      state.user = await authService.getCurrentUser();
      onAuthChanged();
    }
  });
}

/* ==========================================================================
   20. Запуск
   ========================================================================== */
async function init() {
  renderLogo();
  renderTopbar();
  renderFooter();
  bindEvents();

  state.user = await authService.getCurrentUser();
  renderAuthArea();
  renderMenuDrawer();
  renderMegaMenu();
  updateCartUI();
  handleRoute();

  const { products, source, reason } = await productService.load();
  state.products = products;
  state.byId = new Map(products.map((p) => [p.id, p]));
  state.source = source;
  state.sourceReason = reason;
  state.loading = false;
  state.cart = state.cart.filter((i) => state.byId.has(i.id) && i.qty > 0);
  saveCart();
  buildTaxonomy();

  renderMegaMenu();
  renderMenuDrawer();
  renderFooter();
  renderRoute(parseHash());
  updateCartUI();
  if (source === 'demo') console.info(`[Каталог] Показаны демо-товары: ${reason}.`);
}

document.addEventListener('DOMContentLoaded', init);
