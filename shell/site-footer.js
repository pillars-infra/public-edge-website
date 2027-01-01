(() => {
function themedProductIcon(src, theme) {
  return String(src || '').replace(/\/icon-(?:light|dark)\.svg/, `/icon-${theme === 'dark' ? 'dark' : 'light'}.svg`);
}

const currentScript = document.currentScript;
const scriptElement = currentScript || document.querySelector('script[src*="/site-footer.js"]');
const scriptUrl = new URL(scriptElement.src, document.baseURI);
const componentBaseUrl = scriptUrl.href.replace(/\/site-footer\.js(?:\?.*)?$/, '');
const componentReleaseMatch = scriptUrl.pathname.match(/^(.*)\/dist\/footer\/[^/]+\/site-footer\.js$/);
const assetBaseUrl = componentReleaseMatch
  ? `${scriptUrl.origin}${componentReleaseMatch[1]}`
  : componentBaseUrl.replace(/\/dist(?:\/current)?$/, '');
const trustMarkBaseUrl = `${assetBaseUrl}/dist/trust-marks`;
const assetQuery = scriptUrl.search || '';

const SITE_FOOTER_CONFIG = {
  "brand": {
    "logoSrc": "PRODUCTS/pillars-cloud/PNG/icon-64.png",
    "name": "Pillars Cloud",
    "homeHref": "https://pilrs.org/"
  },
  "layout": {
    "maxWidth": "1600px"
  },
  "products": [
    {
      "id": "advfab",
      "label": "AdvFab",
      "href": {
        "en": "https://advfab.org/",
        "zh-CN": "https://advfab.org/zh-CN/"
      },
      "icon": "PRODUCTS/advfab/SVG/icon-light.svg",
      "brandColor": "#0d9488"
    },
    {
      "id": "public-edge",
      "label": "Public Edge",
      "href": {
        "en": "https://pbedge.org/en/",
        "zh-CN": "https://pbedge.org/zh-CN/"
      },
      "icon": "PRODUCTS/public-edge/SVG/icon-light.svg",
      "brandColor": "#e0700b"
    },
    {
      "id": "among-clusters",
      "label": "Among Clusters",
      "href": {
        "en": "https://amocls.org/en/",
        "zh-CN": "https://amocls.org/zh-CN/"
      },
      "icon": "PRODUCTS/among-clusters/SVG/icon-light.svg",
      "brandColor": "#6d5dfc"
    }
  ],
  "contacts": [
    {
      "label": "Pillars Cloud",
      "href": "https://pilrs.org/"
    },
    {
      "label": "GitHub",
      "href": "https://github.com/pillars-infra"
    },
    {
      "label": "Apache-2.0",
      "href": "https://www.apache.org/licenses/LICENSE-2.0"
    }
  ],
  "legal": {
    "copyright": ""
  }
};

const FOOTER_LOCALE_COPY = {
  en: {
    productsLabel: 'Products',
    recordsLabel: 'Company records and public profiles',
    contact: 'Contact Us',
    career: 'Join Us',
    address: 'Where We Are',
    productSuffix: 'product',
    currentProduct: 'current product',
    scrollLeft: 'Scroll left',
    scrollRight: 'Scroll right',
  },
  'zh-CN': {
    productsLabel: '产品网络',
    recordsLabel: '公司记录与公开资料',
    contact: '联系我们',
    career: '加入我们',
    founder: '创始人档案',
    address: '我们在哪里',
    productSuffix: '产品',
    currentProduct: '当前产品',
    scrollLeft: '向左滚动',
    scrollRight: '向右滚动',
  },
  'zh-TW': {
    productsLabel: '產品網路',
    recordsLabel: '公司紀錄與公開資料',
    contact: '聯絡我們',
    career: '加入我們',
    founder: '創辦人檔案',
    address: '我們在哪裡',
    productSuffix: '產品',
    currentProduct: '目前產品',
    scrollLeft: '向左捲動',
    scrollRight: '向右捲動',
  },
  es: { productsLabel: 'Productos', recordsLabel: 'Registros y perfiles públicos', contact: 'Contacto', career: 'Únete', address: 'Dónde estamos', productSuffix: 'producto', currentProduct: 'producto actual', scrollLeft: 'Desplazar a la izquierda', scrollRight: 'Desplazar a la derecha' },
  ar: { productsLabel: 'المنتجات', recordsLabel: 'سجلات الشركة والملفات العامة', contact: 'اتصل بنا', career: 'انضم إلينا', address: 'أين نحن', productSuffix: 'منتج', currentProduct: 'المنتج الحالي', scrollLeft: 'مرر لليسار', scrollRight: 'مرر لليمين' },
  hi: { productsLabel: 'उत्पाद', recordsLabel: 'कंपनी रिकॉर्ड और सार्वजनिक प्रोफाइल', contact: 'संपर्क करें', career: 'हमसे जुड़ें', address: 'हम कहाँ हैं', productSuffix: 'उत्पाद', currentProduct: 'वर्तमान उत्पाद', scrollLeft: 'बाएँ स्क्रॉल करें', scrollRight: 'दाएँ स्क्रॉल करें' },
  'pt-BR': { productsLabel: 'Produtos', recordsLabel: 'Registros e perfis públicos', contact: 'Fale conosco', career: 'Junte-se a nós', address: 'Onde estamos', productSuffix: 'produto', currentProduct: 'produto atual', scrollLeft: 'Rolar para a esquerda', scrollRight: 'Rolar para a direita' },
  bn: { productsLabel: 'পণ্য', recordsLabel: 'কোম্পানি রেকর্ড ও পাবলিক প্রোফাইল', contact: 'যোগাযোগ করুন', career: 'আমাদের সাথে যোগ দিন', address: 'আমরা কোথায়', productSuffix: 'পণ্য', currentProduct: 'বর্তমান পণ্য', scrollLeft: 'বামে স্ক্রল করুন', scrollRight: 'ডানে স্ক্রল করুন' },
  ru: { productsLabel: 'Продукты', recordsLabel: 'Записи компании и публичные профили', contact: 'Связаться', career: 'Присоединиться', address: 'Где мы', productSuffix: 'продукт', currentProduct: 'текущий продукт', scrollLeft: 'Прокрутить влево', scrollRight: 'Прокрутить вправо' },
  ja: { productsLabel: 'プロダクト', recordsLabel: '会社記録と公開プロフィール', contact: 'お問い合わせ', career: '採用情報', address: '所在地', productSuffix: 'プロダクト', currentProduct: '現在のプロダクト', scrollLeft: '左へスクロール', scrollRight: '右へスクロール' },
  fr: { productsLabel: 'Produits', recordsLabel: 'Registres et profils publics', contact: 'Nous contacter', career: 'Nous rejoindre', address: 'Où nous sommes', productSuffix: 'produit', currentProduct: 'produit actuel', scrollLeft: 'Faire défiler à gauche', scrollRight: 'Faire défiler à droite' },
  de: { productsLabel: 'Produkte', recordsLabel: 'Unternehmensregister und öffentliche Profile', contact: 'Kontakt', career: 'Mitmachen', address: 'Wo wir sind', productSuffix: 'Produkt', currentProduct: 'aktuelles Produkt', scrollLeft: 'Nach links scrollen', scrollRight: 'Nach rechts scrollen' },
  ko: { productsLabel: '제품', recordsLabel: '회사 기록 및 공개 프로필', contact: '문의하기', career: '함께하기', address: '위치', productSuffix: '제품', currentProduct: '현재 제품', scrollLeft: '왼쪽으로 스크롤', scrollRight: '오른쪽으로 스크롤' },
  id: { productsLabel: 'Produk', recordsLabel: 'Catatan perusahaan dan profil publik', contact: 'Hubungi kami', career: 'Bergabung', address: 'Lokasi kami', productSuffix: 'produk', currentProduct: 'produk saat ini', scrollLeft: 'Gulir ke kiri', scrollRight: 'Gulir ke kanan' },
  tr: { productsLabel: 'Ürünler', recordsLabel: 'Şirket kayıtları ve herkese açık profiller', contact: 'Bize ulaşın', career: 'Bize katılın', address: 'Neredeyiz', productSuffix: 'ürün', currentProduct: 'geçerli ürün', scrollLeft: 'Sola kaydır', scrollRight: 'Sağa kaydır' },
  vi: { productsLabel: 'Sản phẩm', recordsLabel: 'Hồ sơ công ty và hồ sơ công khai', contact: 'Liên hệ', career: 'Tham gia', address: 'Chúng tôi ở đâu', productSuffix: 'sản phẩm', currentProduct: 'sản phẩm hiện tại', scrollLeft: 'Cuộn sang trái', scrollRight: 'Cuộn sang phải' },
  it: { productsLabel: 'Prodotti', recordsLabel: 'Registri aziendali e profili pubblici', contact: 'Contattaci', career: 'Unisciti a noi', address: 'Dove siamo', productSuffix: 'prodotto', currentProduct: 'prodotto corrente', scrollLeft: 'Scorri a sinistra', scrollRight: 'Scorri a destra' },
  fa: { productsLabel: 'محصولات', recordsLabel: 'سوابق شرکت و پروفایل‌های عمومی', contact: 'تماس با ما', career: 'به ما بپیوندید', address: 'ما کجا هستیم', productSuffix: 'محصول', currentProduct: 'محصول فعلی', scrollLeft: 'اسکرول به چپ', scrollRight: 'اسکرول به راست' },
  ur: { productsLabel: 'مصنوعات', recordsLabel: 'کمپنی ریکارڈز اور عوامی پروفائلز', contact: 'رابطہ کریں', career: 'ہمارے ساتھ شامل ہوں', address: 'ہم کہاں ہیں', productSuffix: 'مصنوعہ', currentProduct: 'موجودہ مصنوعہ', scrollLeft: 'بائیں اسکرول کریں', scrollRight: 'دائیں اسکرول کریں' },
  th: { productsLabel: 'ผลิตภัณฑ์', recordsLabel: 'ทะเบียนบริษัทและโปรไฟล์สาธารณะ', contact: 'ติดต่อเรา', career: 'ร่วมงานกับเรา', address: 'เราอยู่ที่ไหน', productSuffix: 'ผลิตภัณฑ์', currentProduct: 'ผลิตภัณฑ์ปัจจุบัน', scrollLeft: 'เลื่อนไปทางซ้าย', scrollRight: 'เลื่อนไปทางขวา' },
  pl: { productsLabel: 'Produkty', recordsLabel: 'Rejestry firmy i profile publiczne', contact: 'Kontakt', career: 'Dołącz do nas', address: 'Gdzie jesteśmy', productSuffix: 'produkt', currentProduct: 'bieżący produkt', scrollLeft: 'Przewiń w lewo', scrollRight: 'Przewiń w prawo' },
  nl: { productsLabel: 'Producten', recordsLabel: 'Bedrijfsrecords en openbare profielen', contact: 'Contact', career: 'Werk met ons', address: 'Waar we zijn', productSuffix: 'product', currentProduct: 'huidig product', scrollLeft: 'Naar links scrollen', scrollRight: 'Naar rechts scrollen' },
  sw: { productsLabel: 'Bidhaa', recordsLabel: 'Rekodi za kampuni na wasifu wa umma', contact: 'Wasiliana nasi', career: 'Jiunge nasi', address: 'Tulipo', productSuffix: 'bidhaa', currentProduct: 'bidhaa ya sasa', scrollLeft: 'Sogeza kushoto', scrollRight: 'Sogeza kulia' },
  ms: { productsLabel: 'Produk', recordsLabel: 'Rekod syarikat dan profil awam', contact: 'Hubungi kami', career: 'Sertai kami', address: 'Di mana kami', productSuffix: 'produk', currentProduct: 'produk semasa', scrollLeft: 'Tatal ke kiri', scrollRight: 'Tatal ke kanan' },
  fil: { productsLabel: 'Mga produkto', recordsLabel: 'Mga rekord ng kumpanya at pampublikong profile', contact: 'Makipag-ugnayan', career: 'Sumali sa amin', address: 'Nasaan kami', productSuffix: 'produkto', currentProduct: 'kasalukuyang produkto', scrollLeft: 'Mag-scroll pakaliwa', scrollRight: 'Mag-scroll pakanan' },
  uk: { productsLabel: 'Продукти', recordsLabel: 'Записи компанії та публічні профілі', contact: 'Зв’язатися', career: 'Приєднатися', address: 'Де ми', productSuffix: 'продукт', currentProduct: 'поточний продукт', scrollLeft: 'Прокрутити ліворуч', scrollRight: 'Прокрутити праворуч' },
  he: { productsLabel: 'מוצרים', recordsLabel: 'רשומות חברה ופרופילים ציבוריים', contact: 'צרו קשר', career: 'הצטרפו אלינו', address: 'איפה אנחנו', productSuffix: 'מוצר', currentProduct: 'המוצר הנוכחי', scrollLeft: 'גלול שמאלה', scrollRight: 'גלול ימינה' },
  ha: { productsLabel: 'Samfura', recordsLabel: 'Bayanan kamfani da shafukan jama’a', contact: 'Tuntuɓe mu', career: 'Ku shiga ƙungiyarmu', address: 'Inda muke', productSuffix: 'samfur', currentProduct: 'samfur na yanzu', scrollLeft: 'Gungura hagu', scrollRight: 'Gungura dama' },
  el: { productsLabel: 'Προϊόντα', recordsLabel: 'Μητρώα εταιρειών και δημόσια προφίλ', contact: 'Επικοινωνία', career: 'Ελάτε στην ομάδα μας', address: 'Πού βρισκόμαστε', productSuffix: 'προϊόν', currentProduct: 'τρέχον προϊόν', scrollLeft: 'Κύλιση αριστερά', scrollRight: 'Κύλιση δεξιά' },
  cs: { productsLabel: 'Produkty', recordsLabel: 'Firemní rejstříky a veřejné profily', contact: 'Kontaktujte nás', career: 'Přidejte se k nám', address: 'Kde nás najdete', productSuffix: 'produkt', currentProduct: 'aktuální produkt', scrollLeft: 'Posunout doleva', scrollRight: 'Posunout doprava' },
  sv: { productsLabel: 'Produkter', recordsLabel: 'Företagsregister och offentliga profiler', contact: 'Kontakta oss', career: 'Jobba hos oss', address: 'Här finns vi', productSuffix: 'produkt', currentProduct: 'aktuell produkt', scrollLeft: 'Rulla åt vänster', scrollRight: 'Rulla åt höger' },
};

const FOOTER_CONTENT = {
  "en": {
    "products": {
      "advfab": "Network evidence",
      "public-edge": "Public ingress",
      "among-clusters": "Cluster peering"
    },
    "pause": "Pause automatic scrolling",
    "home": "Home"
  },
  "zh-CN": {
    "products": {
      "advfab": "网络证据",
      "public-edge": "公共入口",
      "among-clusters": "集群互联"
    },
    "pause": "暂停自动滚动",
    "home": "首页"
  },
  "zh-TW": {
    "products": {
      "advfab": "網路證據",
      "public-edge": "公共入口",
      "among-clusters": "叢集互聯"
    },
    "pause": "暫停自動捲動",
    "home": "首頁"
  },
  "es": {
    "products": {
      "advfab": "Evidencia de red",
      "public-edge": "Entrada pública",
      "among-clusters": "Interconexión de clústeres"
    },
    "pause": "Pausar desplazamiento automático",
    "home": "Inicio"
  },
  "ar": {
    "products": {
      "advfab": "أدلة الشبكة",
      "public-edge": "مدخل عام",
      "among-clusters": "ربط العناقيد"
    },
    "pause": "إيقاف التمرير التلقائي",
    "home": "الرئيسية"
  },
  "hi": {
    "products": {
      "advfab": "नेटवर्क साक्ष्य",
      "public-edge": "सार्वजनिक इनग्रेस",
      "among-clusters": "क्लस्टर पीयरिंग"
    },
    "pause": "स्वचालित स्क्रॉल रोकें",
    "home": "मुखपृष्ठ"
  },
  "pt-BR": {
    "products": {
      "advfab": "Evidências de rede",
      "public-edge": "Entrada pública",
      "among-clusters": "Interconexão de clusters"
    },
    "pause": "Pausar rolagem automática",
    "home": "Início"
  },
  "bn": {
    "products": {
      "advfab": "নেটওয়ার্ক প্রমাণ",
      "public-edge": "পাবলিক ইনগ্রেস",
      "among-clusters": "ক্লাস্টার পিয়ারিং"
    },
    "pause": "স্বয়ংক্রিয় স্ক্রল থামান",
    "home": "হোম"
  },
  "ru": {
    "products": {
      "advfab": "Сетевые доказательства",
      "public-edge": "Публичный вход",
      "among-clusters": "Связь кластеров"
    },
    "pause": "Приостановить автопрокрутку",
    "home": "Главная"
  },
  "ja": {
    "products": {
      "advfab": "ネットワーク証跡",
      "public-edge": "パブリック入口",
      "among-clusters": "クラスター間接続"
    },
    "pause": "自動スクロールを一時停止",
    "home": "ホーム"
  },
  "fr": {
    "products": {
      "advfab": "Preuves réseau",
      "public-edge": "Entrée publique",
      "among-clusters": "Interconnexion de clusters"
    },
    "pause": "Suspendre le défilement automatique",
    "home": "Accueil"
  },
  "de": {
    "products": {
      "advfab": "Netzwerknachweise",
      "public-edge": "Öffentlicher Eingang",
      "among-clusters": "Cluster-Peering"
    },
    "pause": "Automatisches Scrollen pausieren",
    "home": "Startseite"
  },
  "ko": {
    "products": {
      "advfab": "네트워크 증거",
      "public-edge": "공개 인그레스",
      "among-clusters": "클러스터 피어링"
    },
    "pause": "자동 스크롤 일시 정지",
    "home": "홈"
  },
  "id": {
    "products": {
      "advfab": "Bukti jaringan",
      "public-edge": "Ingress publik",
      "among-clusters": "Peering klaster"
    },
    "pause": "Jeda gulir otomatis",
    "home": "Beranda"
  },
  "tr": {
    "products": {
      "advfab": "Ağ kanıtı",
      "public-edge": "Genel giriş",
      "among-clusters": "Küme eşleme"
    },
    "pause": "Otomatik kaydırmayı duraklat",
    "home": "Ana sayfa"
  },
  "vi": {
    "products": {
      "advfab": "Bằng chứng mạng",
      "public-edge": "Cổng vào công khai",
      "among-clusters": "Kết nối cụm"
    },
    "pause": "Tạm dừng cuộn tự động",
    "home": "Trang chủ"
  },
  "it": {
    "products": {
      "advfab": "Evidenze di rete",
      "public-edge": "Ingresso pubblico",
      "among-clusters": "Interconnessione cluster"
    },
    "pause": "Pausa scorrimento automatico",
    "home": "Home"
  },
  "fa": {
    "products": {
      "advfab": "شواهد شبکه",
      "public-edge": "ورودی عمومی",
      "among-clusters": "اتصال خوشه‌ها"
    },
    "pause": "توقف پیمایش خودکار",
    "home": "خانه"
  },
  "ur": {
    "products": {
      "advfab": "نیٹ ورک شواہد",
      "public-edge": "عوامی داخلہ",
      "among-clusters": "کلسٹر پیئرنگ"
    },
    "pause": "خودکار اسکرول روکیں",
    "home": "صفحۂ اول"
  },
  "th": {
    "products": {
      "advfab": "หลักฐานเครือข่าย",
      "public-edge": "ทางเข้าสาธารณะ",
      "among-clusters": "การเชื่อมคลัสเตอร์"
    },
    "pause": "หยุดเลื่อนอัตโนมัติชั่วคราว",
    "home": "หน้าแรก"
  },
  "pl": {
    "products": {
      "advfab": "Dowody sieciowe",
      "public-edge": "Publiczne wejście",
      "among-clusters": "Łączenie klastrów"
    },
    "pause": "Wstrzymaj automatyczne przewijanie",
    "home": "Strona główna"
  },
  "nl": {
    "products": {
      "advfab": "Netwerkbewijs",
      "public-edge": "Publieke ingang",
      "among-clusters": "Cluster-peering"
    },
    "pause": "Automatisch scrollen pauzeren",
    "home": "Home"
  },
  "sw": {
    "products": {
      "advfab": "Ushahidi wa mtandao",
      "public-edge": "Lango la umma",
      "among-clusters": "Kuunganisha klasta"
    },
    "pause": "Sitisha kusogeza kiotomatiki",
    "home": "Mwanzo"
  },
  "ms": {
    "products": {
      "advfab": "Bukti rangkaian",
      "public-edge": "Laluan masuk awam",
      "among-clusters": "Persandingan kluster"
    },
    "pause": "Jeda tatal automatik",
    "home": "Utama"
  },
  "fil": {
    "products": {
      "advfab": "Ebidensya ng network",
      "public-edge": "Pampublikong pasukan",
      "among-clusters": "Pag-uugnay ng cluster"
    },
    "pause": "I-pause ang awtomatikong pag-scroll",
    "home": "Home"
  },
  "uk": {
    "products": {
      "advfab": "Мережеві докази",
      "public-edge": "Публічний вхід",
      "among-clusters": "З’єднання кластерів"
    },
    "pause": "Призупинити автопрокручування",
    "home": "Головна"
  },
  "he": {
    "products": {
      "advfab": "ראיות רשת",
      "public-edge": "כניסה ציבורית",
      "among-clusters": "קישור אשכולות"
    },
    "pause": "השהיית גלילה אוטומטית",
    "home": "בית"
  },
  "ha": {
    "products": {
      "advfab": "Shaidar hanyar sadarwa",
      "public-edge": "Mashigar jama’a",
      "among-clusters": "Haɗin tarin kwamfutoci"
    },
    "pause": "Dakatar da gungurawa ta atomatik",
    "home": "Shafin farko"
  },
  "el": {
    "products": {
      "advfab": "Στοιχεία δικτύου",
      "public-edge": "Δημόσια είσοδος",
      "among-clusters": "Διασύνδεση συστοιχιών"
    },
    "pause": "Παύση αυτόματης κύλισης",
    "home": "Αρχική σελίδα"
  },
  "cs": {
    "products": {
      "advfab": "Síťové důkazy",
      "public-edge": "Veřejný vstup",
      "among-clusters": "Propojení klastrů"
    },
    "pause": "Pozastavit automatické posouvání",
    "home": "Domů"
  },
  "sv": {
    "products": {
      "advfab": "Nätverksunderlag",
      "public-edge": "Publik ingång",
      "among-clusters": "Klusterkoppling"
    },
    "pause": "Pausa automatisk rullning",
    "home": "Startsida"
  }
};

const ICONS = {
  mark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 19H3L12 3Z"/><path d="M12 7.5 17 17H7L12 7.5Z"/><path d="M12 7.5 9 17M12 7.5 15 17"/></svg>',
  badge: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8 18.5 6v5.4c0 4.1-2.2 7.1-6.5 8.8-4.3-1.7-6.5-4.7-6.5-8.8V6L12 3.8Z"/><path d="m9.4 12 1.8 1.8 3.7-4"/></svg>',
  box: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.8 7.4 4.2v8L12 20.2 4.6 16V8L12 3.8Z"/><path d="M5 8.2 12 12l7-3.8M12 12v8"/></svg>',
  rocket: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3.2 3.1 4.8 6.1 4.8 9 0 2.1-.8 3.9-2.4 5.5H9.6C8 15.9 7.2 14.1 7.2 12c0-2.9 1.6-5.9 4.8-9Z"/><path d="M7.5 13.4 4.5 17.5 8.9 16M16.5 13.4l3 4.1-4.4-1.5"/><circle cx="12" cy="10.4" r="1.9"/></svg>',
  ledger: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 4.5h9.8a2 2 0 0 1 2 2v13H8.8a2.4 2.4 0 0 1-2.4-2.4V4.5Z"/><path d="M9.2 4.5v15M9.2 16.5h9"/><path d="M12.3 9h3.4M12.3 12h2.8"/></svg>',
  registry: '<svg viewBox="222 220 650 640" aria-hidden="true"><path d="M291 777 L505 413 L571 532 L494 666 Z" fill="#ffd619" stroke="none"/><path d="M516 390 L582 275 L792 638 L657 638 Z" fill="#0a7fbe" stroke="none"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 8.7c0-1.4.8-2.2 2.2-2.2h2.7l1.4-2h3.4l1.4 2h2.7c1.4 0 2.2.8 2.2 2.2v8.1c0 1.4-.8 2.2-2.2 2.2H6.7c-1.4 0-2.2-.8-2.2-2.2V8.7Z"/><circle cx="12" cy="13" r="4"/><circle cx="12" cy="13" r="1.2"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3.5" width="7" height="11" rx="3.5"/><path d="M5.5 11.2c0 4 2.3 6.2 6.5 6.2s6.5-2.2 6.5-6.2M12 17.4v3.1M9 20.5h6"/><path d="M4 9.6c-1.3 1.9-1.3 4 0 5.9M20 9.6c1.3 1.9 1.3 4 0 5.9"/></svg>',
  building: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M6 18V9l6-4 6 4v9M9 18v-5M12 18v-5M15 18v-5M8 10h8"/></svg>',
  certificate: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  duns: '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="4" y="15.5" font-size="6.8" font-weight="800">D&amp;B</text></svg>',
  globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2 2.2 3 4.8 3 8s-1 5.8-3 8M12 4c-2 2.2-3 4.8-3 8s1 5.8 3 8"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8 18.5 6v5.4c0 4.1-2.2 7.1-6.5 8.8-4.3-1.7-6.5-4.7-6.5-8.8V6L12 3.8Z"/><path d="m9.3 12 1.8 1.8 3.8-4"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h3v10H5zM6.5 5.5v.1M11 9h3v1.5c.7-1.1 1.7-1.7 3-1.7 2 0 3 1.3 3 4V19h-3v-5.3c0-1.1-.5-1.8-1.5-1.8S14 12.7 14 14v5h-3z"/></svg>',
  crunchbase: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7v10M6 12h3a3 3 0 1 1 0 6H6"/><path d="M18 15.7a3 3 0 1 1 0-3.4"/></svg>',
  angellist: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 20c-1.5-2-2.2-4.1-2.2-6.4V6.2C6.8 4.4 8.2 3 10 3l2 7 2-7c1.8 0 3.2 1.4 3.2 3.2v7.4c0 2.3-.7 4.4-2.2 6.4"/><path d="M7 12h10M8 16h8"/></svg>',
  yc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/><path d="m8.5 8.5 3.5 4 3.5-4M12 12.5v4"/></svg>',
  coffee: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h10v5a5 5 0 0 1-5 5 5 5 0 0 1-5-5Z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16M7 4c1.2.8 1.2 1.6 0 2.4M11 4c1.2.8 1.2 1.6 0 2.4M15 4c1.2.8 1.2 1.6 0 2.4"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="2"/><path d="m5.5 8 6.5 5 6.5-5"/></svg>',
  person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="3"/><path d="M5.8 19c.8-4 2.9-6 6.2-6s5.4 2 6.2 6"/></svg>',
  location: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s6-5.2 6-10a6 6 0 0 0-12 0c0 4.8 6 10 6 10Z"/><circle cx="12" cy="10" r="2"/></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  chevronRight: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
};

function mergeConfig(base, override) {
  if (!override || typeof override !== 'object') return structuredCloneSafe(base);
  const output = structuredCloneSafe(base);
  for (const [key, value] of Object.entries(override)) {
    if (Array.isArray(value)) {
      output[key] = value;
    } else if (value && typeof value === 'object' && output[key] && !Array.isArray(output[key])) {
      output[key] = mergeConfig(output[key], value);
    } else {
      output[key] = value;
    }
  }
  return output;
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

const baseConfig = () => mergeConfig(SITE_FOOTER_CONFIG, window.SITE_FOOTER_CONFIG);

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function icon(name) {
  return ICONS[name] || ICONS.mark;
}

function productIcon(value) {
  const raw = String(value || '').trim();
  if (!raw) return icon('mark');
  if (ICONS[raw]) return icon(raw);
  if (/\.(svg|png|webp|jpe?g|gif)$/i.test(raw) || raw.includes('/')) {
    const src = /^(https?:|data:|\/)/.test(raw) ? raw : `${assetBaseUrl}/${raw.replace(/^\/+/, '')}${assetQuery}`;
    return `<img class="site-footer__product-icon" src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async">`;
  }
  return icon(raw);
}

const normalizeProductId = (value) => String(value || '').trim().toLowerCase();

function boolAttr(value) {
  return value === '' || value === 'true' || value === true;
}

function splitIds(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function localeKey(value) {
  return String(value || '').trim().replaceAll('_', '-').toLowerCase();
}

function supportedLocale(value) {
  const raw = localeKey(value);
  if (!raw) return null;
  if (['zh', 'zh-cn', 'zh-hans', 'zh-hans-cn'].includes(raw)) return 'zh-CN';
  if (['zh-tw', 'zh-hant', 'zh-hant-tw', 'zh-hk', 'zh-mo'].includes(raw)) return 'zh-TW';
  if (raw === 'pt' || raw.startsWith('pt-')) return 'pt-BR';
  const language = raw.split('-')[0];
  return Object.keys(FOOTER_LOCALE_COPY).find((locale) => localeKey(locale) === raw || locale === language) || null;
}

function normalizeLocale(value) {
  return supportedLocale(value) || 'en';
}

function pageLocale(explicitLocale) {
  const explicit = supportedLocale(explicitLocale);
  if (explicit) return explicit;

  const pathLocale = supportedLocale((window.location.pathname || '').split('/').filter(Boolean)[0]);
  if (pathLocale) return pathLocale;

  return supportedLocale(document.documentElement.dataset.locale)
    || supportedLocale(document.documentElement.lang)
    || 'en';
}

function localeCopy(locale) {
  return FOOTER_LOCALE_COPY[normalizeLocale(locale)] || FOOTER_LOCALE_COPY.en;
}

function contentCopy(locale) {
  return FOOTER_CONTENT[normalizeLocale(locale)];
}

function translated(value, locale, fallback = '') {
  if (value && typeof value === 'object') return value[normalizeLocale(locale)] || value.en || fallback;
  return value || fallback;
}

function localeProductLabel(product, locale) {
  return translated(product.label, locale, product.id);
}



// The shared UI supports more languages than the published static routes.
function routeLocale(locale) {
  const normalized = normalizeLocale(locale);
  return ['ha', 'el', 'cs', 'sv'].includes(normalized) ? 'en' : normalized;
}

function localizedHref(href, locale) {
  const normalized = routeLocale(locale);
  if (!href || normalized === 'en') return href;
  try {
    const url = new URL(href);
    url.pathname = `/${normalized}/`;
    return url.href;
  } catch {
    return href;
  }
}

// A per-locale href map ({ en, 'zh-CN' }) is used as is, for sites that do not
// serve every locale path; a plain URL gets the /<locale>/ path rewrite.
function productHref(href, locale) {
  return href && typeof href === 'object' ? translated(href, locale) : localizedHref(href, locale);
}

function assetUrl(value) {
  if (!value) return '';
  if (/^(https?:|data:|\/)/.test(value)) return value;
  return `${trustMarkBaseUrl}/${value}${assetQuery}`;
}

function setContact(contacts, id, label, hrefPrefix = '') {
  if (!label) return contacts;
  return contacts.map((contact) => {
    if (contact.id !== id) return contact;
    return {
      ...contact,
      label,
      title: label,
      href: hrefPrefix ? `${hrefPrefix}${label}` : label,
    };
  });
}

class SiteFooter extends HTMLElement {
  static observedAttributes = [
    'active-product',
    'theme',
    'locale',
    'language-options',
    'language-mode',
    'compact',
    'variant',
    'max-width',
    'brand-logo',
    'brand-name',
    'brand-cn-name',
    'brand-href',
    'brand-description',
    'brand-badge',
    'products-label',
    'product-ids',
    'region',
    'record-ids',
    'records-visible',
    'hide-products',
    'hide-records',
    'copyright',
    'icp',
    'icp-href',
    'mps',
    'mps-href',
    'address',
    'address-title',
    'contact-email',
    'career-email',
    'contact-label',
    'career-label',
  ];

  connectedCallback() {
    this.render();
    window.addEventListener('resize', this.handleViewportChange);
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.marqueeFrame);
    this.railObserver?.disconnect();
    this.railAbort?.abort();
    this.startMarquee = null;
    window.removeEventListener('resize', this.handleViewportChange);
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  handleViewportChange = () => {
    this.updateScrollRails();
  };

  componentConfig() {
    const data = baseConfig();
    const locale = pageLocale(this.getAttribute('locale'));
    const copy = { ...localeCopy(locale), ...contentCopy(locale) };
    const attrMap = [
      ['brand-logo', data.brand, 'logoSrc'],
      ['brand-name', data.brand, 'name'],
      ['brand-cn-name', data.brand, 'cnName'],
      ['brand-href', data.brand, 'homeHref'],
      ['brand-description', data.brand, 'description'],
      ['brand-badge', data.brand, 'badge'],
      ['products-label', data.layout, 'productsLabel'],
      ['copyright', data.legal, 'copyright'],
      ['icp', data.legal, 'icp'],
      ['icp-href', data.legal, 'icpHref'],
      ['mps', data.legal, 'mps'],
      ['mps-href', data.legal, 'mpsHref'],
      ['address', data.legal, 'address'],
      ['address-title', data.legal, 'addressTitle'],
    ];

    attrMap.forEach(([attr, target, key]) => {
      if (this.hasAttribute(attr)) target[key] = this.getAttribute(attr);
    });

    if (!this.hasAttribute('products-label')) data.layout.productsLabel = copy.productsLabel;
    data.brand.name = translated(data.brand.name, locale);
    data.companyRecords = [];
    data.locale = locale;
    data.copy = copy;
    const productIds = splitIds(this.getAttribute('product-ids'));
    if (productIds.length) data.products = data.products.filter((product) => productIds.includes(product.id));

    data.layout.maxWidth = this.getAttribute('max-width') || data.layout.maxWidth || '1600px';
    if (this.hasAttribute('records-visible')) {
      const recordsVisible = Number(this.getAttribute('records-visible'));
      if (Number.isFinite(recordsVisible) && recordsVisible > 0) data.layout.recordsVisible = recordsVisible;
    }
    return data;
  }

  render() {
    const data = this.componentConfig();
    const activeProduct = this.getAttribute('active-product') || '';
    const theme = document.documentElement.dataset?.theme || this.getAttribute('theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const compact = boolAttr(this.getAttribute('compact'));
    const variant = this.getAttribute('variant') || 'standard';

    this.lang = data.locale;
    this.dataset.theme = theme === 'dark' ? 'dark' : 'light';
    this.dataset.compact = compact ? 'true' : 'false';
    this.dataset.variant = variant;
    this.style.setProperty('--site-footer-max-width', data.layout.maxWidth);

    this.innerHTML = `
      <footer class="site-footer" aria-label="${escapeHtml(data.brand.name)}">
        <div class="site-footer__inner">
          ${this.hasAttribute('hide-products') ? '' : this.renderProducts(data.products, activeProduct, data.layout.productsLabel, data.brand, data.locale, data.copy)}
          
          ${this.renderBottom(data.contacts, data.legal, data.copy, data.locale)}
        </div>
      </footer>`;

    this.setupScrollRails();
    requestAnimationFrame(() => this.updateScrollRails());
  }

  renderProducts(products, activeProduct, label, brand, locale, copy) {
    const items = `
      <a class="site-footer__rail-label" href="${escapeHtml(productHref(brand.homeHref, locale))}" aria-label="${escapeHtml(brand.name)} · ${escapeHtml(copy.home)}">
        ${productIcon(brand.logoSrc)}
        <span>${escapeHtml(brand.name)}</span>
      </a>
      ${products.map((product) => this.renderProduct(product, activeProduct, locale, copy)).join('')}`;
    return `<nav class="product-directory" aria-label="${escapeHtml(label || copy.productsLabel)}">${items}</nav>`;
  }

  renderProduct(product, activeProduct, locale, copy) {
    const isActive = normalizeProductId(product.id) === normalizeProductId(activeProduct);
    const style = product.brandColor ? ` style="--item-color: ${escapeHtml(product.brandColor)}"` : '';
    const brandLabel = localeProductLabel(product, locale);
    const description = translated(product.description, locale) || copy.products[product.id] || '';
    const label = brandLabel;
    const aria = [brandLabel, description !== brandLabel && description, isActive ? copy.currentProduct : copy.productSuffix]
      .filter(Boolean).join(', ');
    return `
      <a class="site-footer__product-link" href="${escapeHtml(productHref(product.href, locale))}" data-product-id="${escapeHtml(product.id)}" data-active="${isActive ? 'true' : 'false'}" title="${escapeHtml(aria)}" aria-label="${escapeHtml(aria)}" ${isActive ? 'aria-current="page"' : ''}${style}>
        ${productIcon(themedProductIcon(product.icon, this.dataset?.theme))}
        <span dir="auto">${escapeHtml(label)}</span>
      </a>`;
  }

  renderCompanyRecords(records, recordsVisible, copy) {
    const items = records.map((record) => this.renderCompanyRecord(record)).join('');
    return `
      <section class="site-footer__records-section" aria-label="${escapeHtml(copy.recordsLabel)}">
        ${this.renderScrollRail('records', copy.recordsLabel, items, {}, copy)}
      </section>`;
  }

  renderCompanyRecord(record) {
    const style = record.brandColor ? ` style="--item-color: ${escapeHtml(record.brandColor)}"` : '';
    const aria = `${record.name}. ${record.description}. ${record.detail || record.action}`;
    return `
      <a class="site-footer__trust-mark" href="${escapeHtml(record.href)}" rel="noopener" target="_blank" aria-label="${escapeHtml(aria)}" title="${escapeHtml(record.description)}"${style}>
        <span class="site-footer__trust-logo">
          ${record.logo ? `<img src="${escapeHtml(assetUrl(record.logo))}" alt="" loading="eager" decoding="async">` : icon(record.icon)}
          <span class="site-footer__trust-fallback">${icon(record.icon)}</span>
        </span>
        <strong dir="auto">${escapeHtml(record.name)}</strong>
      </a>`;
  }

  renderScrollRail(kind, ariaLabel, items, options = {}, copy = FOOTER_LOCALE_COPY.en) {
    return `
      <div class="site-footer__rail-shell site-footer__rail-shell--${escapeHtml(kind)}" data-scroll-rail data-can-left="false" data-can-right="false">
        <button class="site-footer__marquee-toggle" type="button" data-marquee-pause hidden aria-pressed="false" aria-label="${escapeHtml(copy.pause)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button>
        <span class="site-footer__rail-fade site-footer__rail-fade--left" aria-hidden="true"></span>
        <button class="site-footer__rail-button site-footer__rail-button--left" type="button" data-scroll-dir="-1" aria-label="${escapeHtml(copy.scrollLeft)}">${icon('chevronLeft')}</button>
        <div class="site-footer__rail-viewport" data-scroll-viewport role="region" aria-label="${escapeHtml(ariaLabel)}" tabindex="0">
          <div class="site-footer__rail-track">
            ${items}
          </div>
        </div>
        <span class="site-footer__rail-fade site-footer__rail-fade--right" aria-hidden="true"></span>
        <button class="site-footer__rail-button site-footer__rail-button--right" type="button" data-scroll-dir="1" aria-label="${escapeHtml(copy.scrollRight)}">${icon('chevronRight')}</button>
      </div>`;
  }

  renderBottom(contacts, legal, copy, locale) {
    return `
      <div class="site-footer__bottom">
        <span class="site-footer__copyright">${escapeHtml(translated(legal.copyright, locale))}</span>
        <nav class="site-footer__contact-row" aria-label="${escapeHtml(copy.contact)}">
          ${contacts.map(({ label, href }) => `<a href="${escapeHtml(href)}" rel="noopener"><span>${escapeHtml(translated(label, locale))}</span></a>`).join('')}
        </nav>
      </div>`;
  }

  prefersReducedMotion() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.siteReduceMotion === 'true';
  }

  setupScrollRails() {
    cancelAnimationFrame(this.marqueeFrame);
    this.marqueeFrame = 0;
    this.startMarquee = null;
    this.railObserver?.disconnect();
    this.railAbort?.abort();
    this.railAbort = new AbortController();
    const { signal } = this.railAbort;
    const rails = [...this.querySelectorAll('[data-scroll-rail]')];
    this.railObserver = new ResizeObserver(() => this.updateScrollRails());
    rails.forEach((rail) => {
      const viewport = rail.querySelector('[data-scroll-viewport]');
      const track = rail.querySelector('.site-footer__rail-track');
      this.railObserver.observe(viewport);
      this.railObserver.observe(track);
      viewport.addEventListener('scroll', () => this.updateScrollRail(rail), { passive: true, signal });
      // Respect manual wheel/touch/keyboard navigation instead of fighting it.
      const manual = () => { rail.resumeAt = performance.now() + 3000; rail.autoPosition = undefined; };
      for (const event of ['wheel', 'pointerdown', 'keydown']) viewport.addEventListener(event, manual, { passive: true, signal });
      rail.querySelector('[data-marquee-pause]').addEventListener('click', (event) => {
        rail.dataset.paused = String(rail.dataset.paused !== 'true');
        event.currentTarget.setAttribute('aria-pressed', rail.dataset.paused);
      }, { signal });
      rail.querySelectorAll('[data-scroll-dir]').forEach((button) => {
        button.addEventListener('click', () => {
          manual();
          viewport.scrollBy({ left: Number(button.dataset.scrollDir) * Math.max(100, viewport.clientWidth * .65),
            behavior: this.prefersReducedMotion() ? 'auto' : 'smooth' });
        }, { signal });
      });
    });
    this.updateScrollRails();
    let previous = 0;
    const tick = (now) => {
      this.marqueeFrame = 0;
      const elapsed = Math.min(now - (previous || now), 64);
      previous = now;
      const blocked = this.prefersReducedMotion() || document.hidden || this.matches(':hover, :focus-within');
      for (const rail of rails) {
        const viewport = rail.querySelector('[data-scroll-viewport]');
        const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        if (blocked || max <= 2 || rail.dataset.paused === 'true' || now < (rail.resumeAt || 0)) {
          rail.autoPosition = undefined;
          continue;
        }
        const direction = rail.autoDirection || 1;
        const next = Math.max(0, Math.min(max, (rail.autoPosition ?? viewport.scrollLeft) + direction * elapsed * .012));
        viewport.scrollLeft = next;
        rail.autoPosition = next;
        if ((direction > 0 && next === max) || (direction < 0 && next === 0)) {
          rail.autoDirection = -direction;
          rail.resumeAt = now + 1400;
        }
      }
      this.startMarquee();
    };
    this.startMarquee = () => {
      if (!this.marqueeFrame && rails.some((rail) => rail.dataset.overflow === 'true')) {
        this.marqueeFrame = requestAnimationFrame(tick);
      }
    };
    this.startMarquee();
  }

  updateScrollRails() {
    this.querySelectorAll('[data-scroll-rail]').forEach((rail) => this.updateScrollRail(rail));
    this.startMarquee?.();
  }

  updateScrollRail(rail) {
    const viewport = rail.querySelector('[data-scroll-viewport]');
    if (!viewport) return;
    const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const overflow = max > 2;
    rail.dataset.overflow = String(overflow);
    rail.dataset.canLeft = String(overflow && viewport.scrollLeft > 2);
    rail.dataset.canRight = String(overflow && viewport.scrollLeft < max - 2);
    rail.querySelector('[data-marquee-pause]').hidden = !overflow;
    rail.querySelectorAll('[data-scroll-dir]').forEach((button) => {
      button.hidden = !overflow;
      button.disabled = Number(button.dataset.scrollDir) < 0 ? viewport.scrollLeft <= 2 : viewport.scrollLeft >= max - 2;
    });
    if (!overflow) {
      viewport.scrollLeft = 0;
      rail.autoPosition = undefined;
      rail.autoDirection = 1;
    }
  }

}

window.SITE_FOOTER_DEFAULT_CONFIG = SITE_FOOTER_CONFIG;
window.SiteFooter = SiteFooter;

if (!customElements.get('site-footer')) {
  customElements.define('site-footer', SiteFooter);
}

})();
