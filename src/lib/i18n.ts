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
  signInGoogle: string;
  previewMode: string;
  installApp: string;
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
  welcomeSubtitle: 'Fast messaging, real voice and video calls, and your built-in AM CHATS personal AI.',
  phoneLabel: 'Authorized phone number',
  regionLabel: 'Region & country code',
  languageLabel: 'App language',
  continueBtn: 'Continue',
  signInGoogle: 'Verify & sign in with Google',
  previewMode: 'Explore in local preview',
  installApp: 'Install AM CHATS',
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
    phoneLabel: 'अधिकृत फ़ोन नंबर',
    regionLabel: 'क्षेत्र और देश कोड',
    languageLabel: 'ऐप भाषा',
    continueBtn: 'जारी रखें',
    signInGoogle: 'Google से सत्यापित करें और साइन इन करें',
    installApp: 'AM CHATS इंस्टॉल करें',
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
    phoneLabel: 'Número de teléfono autorizado',
    regionLabel: 'Región y código de país',
    languageLabel: 'Idioma de la app',
    continueBtn: 'Continuar',
    signInGoogle: 'Verificar e iniciar con Google',
    installApp: 'Instalar AM CHATS',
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
    phoneLabel: 'Numéro de téléphone autorisé',
    regionLabel: 'Région et indicatif',
    languageLabel: 'Langue de l’app',
    continueBtn: 'Continuer',
    signInGoogle: 'Vérifier et continuer avec Google',
    installApp: 'Installer AM CHATS',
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
    phoneLabel: 'رقم الهاتف المعتمد',
    regionLabel: 'المنطقة ورمز الدولة',
    languageLabel: 'لغة التطبيق',
    continueBtn: 'متابعة',
    signInGoogle: 'التحقق والدخول عبر Google',
    installApp: 'تثبيت AM CHATS',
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
    phoneLabel: 'Autorisierte Telefonnummer',
    regionLabel: 'Region & Ländervorwahl',
    languageLabel: 'App-Sprache',
    continueBtn: 'Weiter',
    signInGoogle: 'Mit Google bestätigen & anmelden',
    installApp: 'AM CHATS installieren',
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
    phoneLabel: '認証済み電話番号',
    regionLabel: '地域と国番号',
    languageLabel: 'アプリ言語',
    continueBtn: '続ける',
    signInGoogle: 'Googleで認証してログイン',
    installApp: 'AM CHATSをインストール',
  },
};

export function t(langCode: string): UIStrings {
  return { ...EN, ...(TRANSLATIONS[langCode] || {}) };
}
