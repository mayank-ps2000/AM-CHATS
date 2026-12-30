export interface UIStrings {
  chats: string;
  updates: string;
  calls: string;
  aiTitle: string;
  settings: string;
  searchPlaceholder: string;
  typeMessage: string;
  askAiPlaceholder: string;
  newChat: string;
  online: string;
  offline: string;
  all: string;
  unread: string;
  aiSubtitle: string;
  startChatHint: string;
  voiceCall: string;
  videoCall: string;
  endCall: string;
  mute: string;
  unmute: string;
  speaker: string;
  camera: string;
  keypad: string;
  hold: string;
  myStatus: string;
  recentUpdates: string;
  callHistory: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  phoneLabel: string;
  regionLabel: string;
  languageLabel: string;
  continueBtn: string;
  sendOtp: string;
  verifyOtp: string;
  previewMode: string;
  installApp: string;
  privacyPolicy: string;
}

const EN: UIStrings = {
  chats: 'Chats',
  updates: 'Updates',
  calls: 'Calls',
  aiTitle: 'AM CHATS',
  settings: 'Settings',
  searchPlaceholder: 'Search or start a new chat',
  typeMessage: 'Message',
  askAiPlaceholder: 'Ask AM CHATS anything...',
  newChat: 'New Chat',
  online: 'Online',
  offline: 'Last seen recently',
  all: 'All',
  unread: 'Unread',
  aiSubtitle: 'Personal AI assistant',
  startChatHint: 'Select a chat or talk with AM CHATS AI',
  voiceCall: 'Voice call',
  videoCall: 'Video call',
  endCall: 'End call',
  mute: 'Mute',
  unmute: 'Unmute',
  speaker: 'Speaker',
  camera: 'Camera',
  keypad: 'Keypad',
  hold: 'Hold',
  myStatus: 'My status',
  recentUpdates: 'Recent updates',
  callHistory: 'Recent calls',
  welcomeTitle: 'Welcome to AM CHATS',
  welcomeSubtitle: 'Phone-verified messaging, direct voice and video calling by phone number, and your AM CHATS personal AI.',
  phoneLabel: 'Phone number',
  regionLabel: 'Region & country code',
  languageLabel: 'App language',
  continueBtn: 'Continue',
  sendOtp: 'Send OTP code',
  verifyOtp: 'Verify OTP & Enter',
  previewMode: 'Explore in local preview',
  installApp: 'Install AM CHATS',
  privacyPolicy: 'Privacy Policy',
};

const TRANSLATIONS: Record<string, Partial<UIStrings>> = {
  hi: {
    chats: 'चैट्स',
    updates: 'अपडेट्स',
    calls: 'कॉल्स',
    settings: 'सेटिंग्स',
    searchPlaceholder: 'चैट खोजें या नई शुरू करें',
    typeMessage: 'संदेश लिखें',
    askAiPlaceholder: 'AM CHATS से कुछ भी पूछें...',
    newChat: 'नई चैट',
    online: 'ऑनलाइन',
    all: 'सभी',
    unread: 'अपठित',
    aiSubtitle: 'व्यक्तिगत AI सहायक',
    welcomeTitle: 'AM CHATS में आपका स्वागत है',
    phoneLabel: 'फ़ोन नंबर',
    regionLabel: 'क्षेत्र और देश कोड',
    languageLabel: 'ऐप भाषा',
    continueBtn: 'जारी रखें',
    sendOtp: 'OTP कोड भेजें',
    verifyOtp: 'OTP सत्यापित करें',
    installApp: 'AM CHATS इंस्टॉल करें',
    privacyPolicy: 'गोपनीयता नीति',
  },
  es: {
    chats: 'Chats',
    updates: 'Novedades',
    calls: 'Llamadas',
    settings: 'Ajustes',
    searchPlaceholder: 'Buscar o iniciar un chat',
    typeMessage: 'Mensaje',
    askAiPlaceholder: 'Pregúntale a AM CHATS...',
    newChat: 'Nuevo chat',
    online: 'En línea',
    all: 'Todos',
    unread: 'No leídos',
    aiSubtitle: 'Asistente personal de IA',
    welcomeTitle: 'Bienvenido a AM CHATS',
    phoneLabel: 'Número de teléfono',
    regionLabel: 'Región y código de país',
    languageLabel: 'Idioma de la app',
    continueBtn: 'Continuar',
    sendOtp: 'Enviar código OTP',
    verifyOtp: 'Verificar OTP y entrar',
    installApp: 'Instalar AM CHATS',
    privacyPolicy: 'Política de privacidad',
  },
  fr: {
    chats: 'Discussions',
    updates: 'Actus',
    calls: 'Appels',
    settings: 'Paramètres',
    searchPlaceholder: 'Rechercher ou démarrer',
    typeMessage: 'Message',
    askAiPlaceholder: 'Demandez à AM CHATS...',
    newChat: 'Nouveau',
    online: 'En ligne',
    all: 'Toutes',
    unread: 'Non lues',
    aiSubtitle: 'Assistant IA personnel',
    welcomeTitle: 'Bienvenue sur AM CHATS',
    phoneLabel: 'Numéro de téléphone',
    regionLabel: 'Région et indicatif',
    languageLabel: 'Langue de l’app',
    continueBtn: 'Continuer',
    sendOtp: 'Envoyer le code OTP',
    verifyOtp: 'Vérifier et entrer',
    installApp: 'Installer AM CHATS',
    privacyPolicy: 'Confidentialité',
  },
  ar: {
    chats: 'الدردشات',
    updates: 'المستجدات',
    calls: 'المكالمات',
    settings: 'الإعدادات',
    searchPlaceholder: 'ابحث أو ابدأ محادثة جديدة',
    typeMessage: 'رسالة',
    askAiPlaceholder: 'اسأل AM CHATS أي شيء...',
    newChat: 'محادثة جديدة',
    online: 'متصل',
    all: 'الكل',
    unread: 'غير مقروءة',
    aiSubtitle: 'المساعد الشخصي بالذكاء الاصطناعي',
    welcomeTitle: 'مرحبًا بك في AM CHATS',
    phoneLabel: 'رقم الهاتف',
    regionLabel: 'المنطقة ورمز الدولة',
    languageLabel: 'لغة التطبيق',
    continueBtn: 'متابعة',
    sendOtp: 'إرسال رمز التحقق OTP',
    verifyOtp: 'تأكيد الرمز والدخول',
    installApp: 'تثبيت AM CHATS',
    privacyPolicy: 'سياسة الخصوصية',
  },
  de: {
    chats: 'Chats',
    updates: 'Aktuelles',
    calls: 'Anrufe',
    settings: 'Einstellungen',
    searchPlaceholder: 'Suchen oder neuen Chat starten',
    typeMessage: 'Nachricht',
    askAiPlaceholder: 'Frag AM CHATS etwas...',
    newChat: 'Neuer Chat',
    online: 'Online',
    all: 'Alle',
    unread: 'Ungelesen',
    aiSubtitle: 'Persönlicher KI-Assistent',
    welcomeTitle: 'Willkommen bei AM CHATS',
    phoneLabel: 'Telefonnummer',
    regionLabel: 'Region & Ländervorwahl',
    languageLabel: 'App-Sprache',
    continueBtn: 'Weiter',
    sendOtp: 'OTP-Code senden',
    verifyOtp: 'OTP bestätigen & starten',
    installApp: 'AM CHATS installieren',
    privacyPolicy: 'Datenschutz',
  },
  ja: {
    chats: 'トーク',
    updates: '最新情報',
    calls: '通話',
    settings: '設定',
    searchPlaceholder: '検索または新規チャット',
    typeMessage: 'メッセージ',
    askAiPlaceholder: 'AM CHATSに質問する...',
    newChat: '新規トーク',
    online: 'オンライン',
    all: 'すべて',
    unread: '未読',
    aiSubtitle: 'パーソナルAIアシスタント',
    welcomeTitle: 'AM CHATSへようこそ',
    phoneLabel: '電話番号',
    regionLabel: '地域と国番号',
    languageLabel: 'アプリ言語',
    continueBtn: '続ける',
    sendOtp: 'OTPコードを送信',
    verifyOtp: '認証して開始',
    installApp: 'AM CHATSをインストール',
    privacyPolicy: 'プライバシーポリシー',
  },
};

export function t(langCode: string): UIStrings {
  return { ...EN, ...(TRANSLATIONS[langCode] || {}) };
}
