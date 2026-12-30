/**
 * On-device Offline AM CHATS AI engine.
 * Runs 100% locally without internet for drafting, math, translations, planning,
 * text polishing, unit conversions, and AM CHATS feature guidance.
 */

export interface OfflineAIInput {
  prompt: string;
  language?: string;
  region?: string;
  userName?: string;
}

/**
 * Safe recursive-descent arithmetic evaluator (+, -, *, /, %, ^, parentheses).
 * Never uses eval() or Function().
 */
export function safeEvalMath(expr: string): number | null {
  const cleaned = expr.replace(/[×x]/gi, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!cleaned || !/^[0-9+\-*/().%^]+$/.test(cleaned) || cleaned.length > 80) {
    return null;
  }

  let pos = 0;

  const peek = () => cleaned[pos];
  const consume = () => cleaned[pos++];

  const parseNumber = (): number | null => {
    const start = pos;
    let seenDot = false;
    while (pos < cleaned.length && (/[0-9]/.test(cleaned[pos]) || (!seenDot && cleaned[pos] === '.'))) {
      if (cleaned[pos] === '.') seenDot = true;
      pos += 1;
    }
    if (pos === start) return null;
    const val = Number(cleaned.slice(start, pos));
    return Number.isFinite(val) ? val : null;
  };

  const parsePrimary = (): number | null => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (val === null || peek() !== ')') return null;
      consume();
      return val;
    }
    if (peek() === '-') {
      consume();
      const inner = parsePrimary();
      return inner === null ? null : -inner;
    }
    if (peek() === '+') {
      consume();
      return parsePrimary();
    }
    return parseNumber();
  };

  const parsePower = (): number | null => {
    let base = parsePrimary();
    if (base === null) return null;
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      base = Math.pow(base, exp);
      if (!Number.isFinite(base)) return null;
    }
    return base;
  };

  const parseTerm = (): number | null => {
    let left = parsePower();
    if (left === null) return null;
    while (pos < cleaned.length && (peek() === '*' || peek() === '/' || peek() === '%')) {
      const op = consume();
      const right = parsePower();
      if (right === null) return null;
      if ((op === '/' || op === '%') && right === 0) return null;
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
      if (!Number.isFinite(left)) return null;
    }
    return left;
  };

  const parseExpression = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (pos < cleaned.length && (peek() === '+' || peek() === '-')) {
      const op = consume();
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
      if (!Number.isFinite(left)) return null;
    }
    return left;
  };

  const result = parseExpression();
  if (result === null || pos !== cleaned.length) return null;
  return Number(result.toPrecision(12));
}

const PHRASEBOOK: Array<{
  keys: string[];
  en: string;
  hi: string;
  es: string;
  fr: string;
  ar: string;
  de: string;
  ja: string;
}> = [
  {
    keys: ['hello', 'hi', 'hey', 'namaste', 'hola'],
    en: 'Hello! How are you doing today?',
    hi: 'नमस्ते! आप कैसे हैं?',
    es: '¡Hola! ¿Cómo estás hoy?',
    fr: 'Bonjour ! Comment allez-vous aujourd’hui ?',
    ar: 'مرحبًا! كيف حالك اليوم؟',
    de: 'Hallo! Wie geht es dir heute?',
    ja: 'こんにちは！お元気ですか？',
  },
  {
    keys: ['see you', '7 pm', 'later', 'meet'],
    en: 'See you at 7 PM!',
    hi: 'शाम 7 बजे मिलते हैं!',
    es: '¡Nos vemos a las 7 PM!',
    fr: 'À ce soir à 19h !',
    ar: 'أراك في الساعة 7 مساءً!',
    de: 'Bis heute Abend um 19 Uhr!',
    ja: '夜7時に会いましょう！',
  },
  {
    keys: ['thank', 'thanks', 'appreciate'],
    en: 'Thank you so much for your help!',
    hi: 'आपकी मदद के लिए बहुत-बहुत धन्यवाद!',
    es: '¡Muchas gracias por tu ayuda!',
    fr: 'Merci beaucoup pour votre aide !',
    ar: 'شكرًا جزيلاً على مساعدتك!',
    de: 'Vielen Dank für deine Hilfe!',
    ja: '助けてくれて本当にありがとう！',
  },
  {
    keys: ['sorry', 'apolog', 'late'],
    en: 'Sorry for the delay—I will get back to you shortly.',
    hi: 'देरी के लिए माफ़ी—मैं जल्द ही आपसे संपर्क करता हूँ।',
    es: 'Perdón por la demora, te respondo en breve.',
    fr: 'Désolé pour le retard, je reviens vers vous très vite.',
    ar: 'آسف على التأخير، سأعود إليك قريبًا.',
    de: 'Entschuldigung für die Verspätung, ich melde mich gleich.',
    ja: '遅れてすみません。すぐに連絡します。',
  },
  {
    keys: ['good morning', 'morning'],
    en: 'Good morning! Wishing you a productive day.',
    hi: 'सुप्रभात! आपका दिन शुभ हो।',
    es: '¡Buenos días! Que tengas un excelente día.',
    fr: 'Bonjour ! Je vous souhaite une excellente journée.',
    ar: 'صباح الخير! أتمنى لك يومًا سعيدًا.',
    de: 'Guten Morgen! Ich wünsche dir einen tollen Tag.',
    ja: 'おはようございます！良い一日を。',
  },
  {
    keys: ['call me', 'phone', 'on a call'],
    en: 'Can we hop on a quick call when you are free?',
    hi: 'क्या आप फ़्री होने पर एक छोटी कॉल कर सकते हैं?',
    es: '¿Podemos hacer una llamada rápida cuando estés libre?',
    fr: 'Peut-on s’appeler rapidement quand vous êtes libre ?',
    ar: 'هل يمكننا إجراء مكالمة سريعة عندما تكون متاحًا؟',
    de: 'Können wir kurz telefonieren, sobald du Zeit hast?',
    ja: 'お時間のあるときに少し通話できますか？',
  },
];

function extractQuotedText(prompt: string): string | null {
  const m = prompt.match(/["“]([^"”]{2,240})["”]/);
  return m ? m[1] : null;
}

export function generateOfflineAIReply({
  prompt,
  language = 'en',
  region = 'Global',
  userName = 'there',
}: OfflineAIInput): string {
  const raw = prompt.trim();
  const lower = raw.toLowerCase();

  // 1. Safe Math Check
  const mathCandidate = raw
    .replace(/^(what\s+is|calculate|calc|solve|compute|=)\s+/i, '')
    .replace(/\?+$/, '')
    .trim();
  if (/^[0-9+\-*/().%^×x÷\s]+$/i.test(mathCandidate) && /[0-9]/.test(mathCandidate) && /[+\-*/%^×÷]/.test(mathCandidate)) {
    const val = safeEvalMath(mathCandidate);
    if (val !== null) {
      return `**Result (Offline Calc):** ${mathCandidate} = **${val}**\n\nI computed this locally on your device with no internet connection.`;
    }
  }

  // 2. Unit conversion quick helper
  const unitMatch = lower.match(/(\d+(?:\.\d+)?)\s*(km|mi|miles|kg|lb|lbs|c|f|cm|in)\s*(?:to|in)\s*(km|mi|miles|kg|lb|lbs|c|f|cm|in)/);
  if (unitMatch) {
    const n = Number(unitMatch[1]);
    const from = unitMatch[2].replace('miles', 'mi').replace('lbs', 'lb');
    const to = unitMatch[3].replace('miles', 'mi').replace('lbs', 'lb');
    let converted: number | null = null;
    if (from === 'km' && to === 'mi') converted = n * 0.621371;
    else if (from === 'mi' && to === 'km') converted = n * 1.60934;
    else if (from === 'kg' && to === 'lb') converted = n * 2.20462;
    else if (from === 'lb' && to === 'kg') converted = n * 0.453592;
    else if (from === 'c' && to === 'f') converted = (n * 9) / 5 + 32;
    else if (from === 'f' && to === 'c') converted = ((n - 32) * 5) / 9;
    else if (from === 'cm' && to === 'in') converted = n / 2.54;
    else if (from === 'in' && to === 'cm') converted = n * 2.54;
    if (converted !== null) {
      return `**Offline Conversion:** ${n} ${from.toUpperCase()} = **${converted.toFixed(2)} ${to.toUpperCase()}**`;
    }
  }

  // 3. Built-in AM CHATS Offline Guide
  if (/linked device|qr code|companion|link a device|desktop|smartwatch|carplay|android auto/.test(lower)) {
    return [
      '**AM CHATS Linked Devices (Offline Guide)**',
      '1. Open **Settings > Linked Devices**.',
      '2. Tap **Link a Device** to scan a QR code or use an **8-character phone-number linking code**.',
      '3. Link up to **4 additional devices** (AM CHATS Web, Windows/Mac, tablets, companion phone, watch, XR glasses, or car display).',
      '4. Devices sync independently even if your main phone is offline; unused links auto-logout after **14 days** of inactivity.',
    ].join('\n');
  }

  if (/chat lock|pin|two-step|2fa|security|encrypt|backup|report|block|spam/.test(lower)) {
    return [
      '**AM CHATS Privacy & Security Controls**',
      '• **Two-Step Verification PIN:** Set a 6-digit PIN in **Settings > Security**.',
      '• **Chat Lock:** Gate sensitive threads with your passcode (hides previews inside the Locked Chats folder).',
      '• **Encrypted Backups & Disappearing Messages:** Toggle timers per chat (`24h` / `7d`) and configure backups under **Storage & Backups**.',
      '• **Safety Controls:** Block contacts, run silent reports, and receive on-device spam link warnings automatically.',
    ].join('\n');
  }

  if (/group|contact|1024|1,024|channel|self.?message|broadcast/.test(lower)) {
    return [
      '**Groups, Contacts & Channels in AM CHATS**',
      '• Tap **New Chat (+)** to switch to **Saved Contacts** or **New Group** (supports up to **1,024 members**).',
      '• Use **Message Yourself** to move notes, photos, videos, and documents between linked devices.',
      '• Open **Updates > Channels** to follow or launch one-way broadcast Channels alongside 24-hour Status updates.',
    ].join('\n');
  }

  if (/avatar|dp|profile picture|theme|dark mode|light mode/.test(lower)) {
    return [
      '**Customize Your DP, Avatar & Theme**',
      '• Go to **Settings > Profile** to upload your own photo (DP) from your device or open **Avatar Studio** to design a custom vector avatar.',
      '• Switch between **Obsidian Emerald**, **Daylight Mint**, **Cyber Sapphire**, **Aurora Violet**, and **Solar Amber** in **Settings > Appearance & Themes**.',
    ].join('\n');
  }

  // 4. Translation helper (offline phrasebook + clean fallback)
  if (/translate/.test(lower)) {
    const matched = PHRASEBOOK.find((entry) => entry.keys.some((k) => lower.includes(k)));
    if (matched) {
      return [
        '**Offline Phrasebook Translation:**',
        `• **English:** ${matched.en}`,
        `• **Hindi:** ${matched.hi}`,
        `• **Spanish:** ${matched.es}`,
        `• **French:** ${matched.fr}`,
        `• **German:** ${matched.de}`,
        `• **Arabic:** ${matched.ar}`,
        `• **Japanese:** ${matched.ja}`,
      ].join('\n');
    }
    const quoted = extractQuotedText(raw);
    return [
      `**Offline Mode Translation Notice:**`,
      quoted
        ? `I saved "${quoted}" locally. Full neural translation requires an internet connection — reconnect anytime for instant ${language.toUpperCase()} translation.`
        : `For offline use, I have a built-in phrasebook for greetings, scheduling, thank-you notes, apologies, and calls. Reconnect to translate arbitrary paragraphs.`,
    ].join('\n');
  }

  // 5. Drafting templates
  if (/birthday/.test(lower)) {
    return [
      `**Birthday Wish Drafts (Offline):**`,
      `> Happy Birthday! Wishing you a year full of health, laughter, and exciting milestones. Hope you have an unforgettable day! 🎉`,
      ``,
      `> Warmest birthday wishes! Grateful for your friendship and all the great memories—let's catch up soon over coffee or a call.`,
    ].join('\n');
  }

  if (/reschedul|postpone|move.*call|move.*meeting/.test(lower)) {
    return [
      `**Reschedule Message Draft (Offline):**`,
      `> Hi! Something urgent came up—would it be okay if we move our call to later today or tomorrow at a time that suits you? Sorry for the short notice!`,
    ].join('\n');
  }

  if (/thank|grateful/.test(lower)) {
    return [
      `**Thank-You Draft (Offline):**`,
      `> Thank you so much for taking the time to help out—I really appreciate it! Let me know whenever I can return the favor.`,
    ].join('\n');
  }

  if (/apolog|sorry/.test(lower)) {
    return [
      `**Apology Draft (Offline):**`,
      `> I am really sorry for the delay on my end. I appreciate your patience and will follow up with everything you need right away.`,
    ].join('\n');
  }

  if (/draft|write a|reply to|business|quote|follow up/.test(lower)) {
    const context = extractQuotedText(raw);
    if (context) {
      return [
        `**Quick Reply Drafts (Offline):**`,
        `• **Friendly:** > Thanks for sharing! "${context.slice(0, 60)}" sounds great—I will follow up soon.`,
        `• **Concise:** > Got it, thank you! Will update you shortly.`,
        `• **Formal:** > Thank you for your message. I have noted this and will respond with details shortly.`,
      ].join('\n');
    }
    return [
      `**Message Draft (Offline):**`,
      `> Hi there! Reaching out with a quick update regarding ${raw.replace(/^(draft|write)\s+(a|an|me)?\s*/i, '').slice(0, 90)}. Let me know what works best for you!`,
    ].join('\n');
  }

  // 6. Trip / Study / Weekend / Schedule planning
  if (/plan|trip|itinerary|weekend|schedule|routine/.test(lower)) {
    return [
      `**Structured Offline Plan (${region}):**`,
      `1. **Set the goal:** Pick 2–3 must-do stops or tasks so the schedule stays relaxed.`,
      `2. **Morning block:** Handle travel, key errands, or your highest-focus activity early.`,
      `3. **Midday break:** Reserve 60–90 minutes for food, rest, and sharing a Status update with your group.`,
      `4. **Evening wrap-up:** Confirm transport or tomorrow's checklist inside your **AM CHATS Self-Chat**.`,
      ``,
      `Tip: Add your travel crew to a **Group Chat** so everyone keeps maps, voice notes, and documents in one thread.`,
    ].join('\n');
  }

  // 7. Greeting / identity
  if (/^(hi|hello|hey|good morning|good evening|namaste|who are you|help)\b/.test(lower)) {
    return [
      `Hey ${userName}! I am **AM CHATS**, running in **On-Device Offline Mode**.`,
      `Even without internet, you can ask me to:`,
      `• **Draft messages** (birthday, reschedule, apology, quick replies)`,
      `• **Calculate math** (e.g., \`(240 * 1.18) + 45\`)`,
      `• **Convert units** (e.g., \`10 km to mi\`, \`25 c to f\`)`,
      `• **Translate common phrases** across 7 languages`,
      `• **Build quick plans** or explain AM CHATS features (QR login, Linked Devices, Chat Lock, Groups)`,
    ].join('\n');
  }

  // 8. Honest general fallback when offline
  return [
    `**AM CHATS Offline Mode**`,
    `I received your note: *"${raw.slice(0, 120)}${raw.length > 120 ? '...' : ''}"*`,
    ``,
    `You are currently chatting **without internet**, so I am running on-device tools only. Try:`,
    `• *"Draft a message to reschedule a call"*`,
    `• *"Translate 'See you at 7 PM'"*`,
    `• *"Calculate 1250 * 0.18"* or *"15 km to mi"*`,
    `• *"How do I link devices or enable Chat Lock?"*`,
    ``,
    `Reconnect to the internet (or turn off Offline AI toggle) for full live AI responses.`,
  ].join('\n');
}
