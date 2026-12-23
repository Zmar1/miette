/* ==========================================================================
   Textes de l'interface — français / arabe (RTL).
   Pour ajouter une langue : dupliquer un bloc, traduire, puis ajouter son code
   dans LANGS. Les variables s'écrivent {nom}.
   ========================================================================== */

const LANGS = { fr: { dir: 'ltr', locale: 'fr-FR' }, ar: { dir: 'rtl', locale: 'ar-TN' } };

const I18N = {
  fr: {
    pageTitle: 'miette — On mange quoi ?',
    skip: 'Aller directement aux restaurants',
    tagline: 'Le guide gourmand <em>de quartier</em>',
    demo: '✳ Démo',
    langSwitch: 'عربي',
    langSwitchAria: 'Passer l’interface en arabe',
    addPlace: 'Ajouter une adresse',
    tickerLabel: 'Offres du moment',
    tickerAria: 'Bons plans du moment',
    tickerItem: '{offer} chez <strong>{name}</strong>',
    tickerEmpty: 'Pas de bon plan en cours dans cette ville — revenez bientôt !',
    sidebarAria: 'Découvrir des restaurants',

    morning: 'Bonjour ☀️ Un petit-déj ?', lunch: 'C’est l’heure du déjeuner 🍽️', afternoon: 'Un petit creux ? 🍪', evening: 'Bonsoir 🌙 On sort dîner ?', night: 'Fringale nocturne 🌜',
    momentMorning: 'ce matin', momentLunch: 'ce midi', momentAfternoon: 'cet aprèm', momentEvening: 'ce soir', momentNight: 'cette nuit',
    title: 'On mange <em>quoi</em><br>{moment}&nbsp;?',
    intro: 'Les bonnes tables, les pépites cachées et les bons plans autour de vous. Pas d’idée&nbsp;? Laissez faire le hasard.',
    searchLabel: 'Rechercher un restaurant, un plat, une cuisine ou un quartier',
    surprise: 'Surprends-moi', surpriseTitle: 'Tirer une adresse au hasard',

    kickerCraving: '01 — Votre envie', kickerSelection: '02 — La sélection', toExplore: 'À explorer',
    categoriesAria: 'Filtrer par spécialité',
    filterPromo: 'Bons plans', filterOpen: 'Ouvert', filterOpenTitle: 'Uniquement les adresses ouvertes maintenant', favTitle: 'Afficher mes favoris', favSr: ' favoris',
    moreFilters: 'Filtres & tri', budget: 'Budget', services: 'Services', sortBy: 'Trier par',
    sortRecommended: 'Recommandés', sortDistance: 'Les plus proches', sortRating: 'Les mieux notés', sortPrice: 'Les moins chers',
    clearFilters: 'Tout effacer',

    descFavorites: 'Vos adresses chouchoutées, gardées dans ce navigateur',
    descPosition: 'Triées de la plus proche à la plus éloignée',
    descDefault: 'Des adresses fictives pour découvrir le concept',
    descZone: 'Dans la zone affichée sur la carte',
    wholeCity: 'Toute la ville',
    emptyFavTitle: 'Pas encore de coup de cœur.', emptyFavText: 'Touchez le ♥ d’une adresse pour la retrouver ici.', emptyFavButton: 'Voir toutes les adresses',
    emptyTitle: 'Rien au menu pour le moment.', emptyText: 'Essayez une autre recherche, élargissez la zone ou modifiez vos filtres.', emptyButton: 'Réinitialiser les filtres',
    footer: 'Fait avec <span>♥</span> et beaucoup de gourmandise.',

    mapAria: 'Carte des restaurants', mapFallback: 'La carte n’a pas pu être chargée. Vérifiez votre connexion Internet ; la liste reste disponible.',
    exploring: 'Vous explorez', cityLabel: 'Choisir la ville',
    legend: '= bon plan dispo', mapCaption: 'La carte des bons vivants', mapCaptionSmall: 'Touchez une pastille pour les détails',
    locate: 'Me géolocaliser', searchArea: 'Rechercher dans cette zone', youAreHere: 'Vous êtes ici',
    viewSwitchAria: 'Changer d’affichage', viewList: 'Liste', viewMap: 'Carte',

    favAdded: '{name} ajouté à vos favoris ♥', favRemoved: '{name} retiré de vos favoris',
    surprisePick: '🎲 Le hasard a choisi : {name} !', noSurprise: 'Aucune adresse à tirer au sort avec ces filtres.',
    mapUnavailable: 'La carte est indisponible pour le moment.',
    geoUnsupported: 'La géolocalisation n’est pas disponible sur cet appareil.', geoSearching: '📍 Recherche de votre position…',
    geoFound: 'Position trouvée ! Les distances sont à vol d’oiseau.', geoOutside: 'Pas encore disponible dans votre zone. Villes couvertes : {cities}.',
    geoDenied: 'Autorisez la géolocalisation dans votre navigateur pour utiliser cette fonction.', geoUnavailable: 'Votre position est momentanément indisponible.', geoTimeout: 'La recherche de position a expiré. Réessayez.', geoError: 'Impossible de déterminer votre position.',
    demoContact: 'Démo : les numéros sont fictifs, aucun appel n’est passé.', linkCopied: 'Lien copié dans le presse-papiers 🔗', shareFail: 'Partage impossible sur cet appareil.',
    cityChanged: 'Bienvenue à {city} !', zoneResults: '{n} adresse(s) dans cette zone',

    seeDetails: 'Voir la fiche de {name}', addFav: 'Ajouter aux favoris', removeFav: 'Retirer des favoris',
    ratingAria: 'Note {rating} sur 5', reviews: '{n} avis', promoAvailable: 'bon plan disponible',
    openUntil: 'Ouvert · jusqu’à {time}', closingSoon: 'Ferme bientôt · {time}', opensAt: 'Fermé · ouvre à {time}', opensTomorrow: 'Fermé · ouvre demain à {time}', opensDay: 'Fermé · ouvre {day} à {time}', noHours: 'Horaires non communiqués', open24: 'Ouvert 24 h/24',
    walk: '{n} min à pied',

    details: 'Voir la fiche', go: 'Y aller ↗', close: 'Fermer',
    hours: 'Horaires', today: 'Aujourd’hui', closed: 'Fermé', ramadanHours: '🌙 Horaires spéciaux Ramadan',
    specialties: 'Spécialités', servicesTitle: 'Sur place', address: 'Adresse', avgPrice: 'Prix moyen', perPerson: '/ pers.', distance: 'Distance',
    directions: 'Itinéraire', waze: 'Waze', call: 'Appeler', whatsapp: 'WhatsApp', share: 'Partager', showOnMap: 'Voir sur la carte', report: 'Signaler une erreur',
    shareText: '{name} — {category} à {area}. Trouvé sur miette :',

    suggestTitle: 'Proposer une adresse', reportTitle: 'Signaler une erreur',
    suggestIntro: 'Vous connaissez une bonne adresse ou vous êtes restaurateur ? Référencement gratuit pendant le lancement.',
    reportIntro: 'Horaires, téléphone, fermeture définitive… Aidez-nous à garder les infos à jour.',
    fieldName: 'Nom du lieu', fieldCity: 'Ville', fieldArea: 'Quartier / adresse', fieldCategory: 'Type de cuisine', fieldPhone: 'Téléphone (facultatif)', fieldMessage: 'Message', fieldOwner: 'Je suis le gérant / propriétaire',
    submit: 'Envoyer', cancel: 'Annuler', sent: 'Merci ! Votre messagerie s’ouvre pour finaliser l’envoi.',
    mailSubjectSuggest: 'Nouvelle adresse proposée', mailSubjectReport: 'Correction d’une fiche'
  },

  ar: {
    pageTitle: 'miette — ماذا نأكل؟',
    skip: 'الانتقال مباشرة إلى المطاعم',
    tagline: 'دليل الأكل <em>في حيّك</em>',
    demo: '✳ تجريبي',
    langSwitch: 'FR',
    langSwitchAria: 'Passer l’interface en français',
    addPlace: 'أضف عنوانًا',
    tickerLabel: 'عروض اليوم',
    tickerAria: 'العروض الحالية',
    tickerItem: '{offer} عند <strong>{name}</strong>',
    tickerEmpty: 'لا توجد عروض حاليًا في هذه المدينة — عُد قريبًا!',
    sidebarAria: 'اكتشف المطاعم',

    morning: 'صباح الخير ☀️ فطور؟', lunch: 'وقت الغداء 🍽️', afternoon: 'جوعان شوية؟ 🍪', evening: 'مساء الخير 🌙 نتعشّاو برّا؟', night: 'جوع آخر الليل 🌜',
    momentMorning: 'هذا الصباح', momentLunch: 'في الغداء', momentAfternoon: 'بعد الظهر', momentEvening: 'هذه الليلة', momentNight: 'في الليل',
    title: 'ماذا <em>نأكل</em><br>{moment}؟',
    intro: 'أفضل المطاعم والعناوين المخفية والعروض من حولك. ما عندكش فكرة؟ خلّي الصدفة تختار.',
    searchLabel: 'ابحث عن مطعم أو طبق أو مطبخ أو حيّ',
    surprise: 'فاجئني', surpriseTitle: 'اختيار عنوان عشوائي',

    kickerCraving: '01 — شنوّة تشتهي', kickerSelection: '02 — الاختيار', toExplore: 'للاكتشاف',
    categoriesAria: 'تصفية حسب الاختصاص',
    filterPromo: 'عروض', filterOpen: 'مفتوح', filterOpenTitle: 'العناوين المفتوحة الآن فقط', favTitle: 'عرض المفضّلة', favSr: ' مفضّلة',
    moreFilters: 'تصفية وترتيب', budget: 'الميزانية', services: 'الخدمات', sortBy: 'ترتيب حسب',
    sortRecommended: 'المقترحة', sortDistance: 'الأقرب', sortRating: 'الأعلى تقييمًا', sortPrice: 'الأرخص',
    clearFilters: 'مسح الكل',

    descFavorites: 'عناوينك المفضّلة، محفوظة في هذا المتصفح',
    descPosition: 'مرتّبة من الأقرب إلى الأبعد',
    descDefault: 'عناوين وهمية لاكتشاف الفكرة',
    descZone: 'داخل المنطقة الظاهرة على الخريطة',
    wholeCity: 'كل المدينة',
    emptyFavTitle: 'لا توجد مفضّلة بعد.', emptyFavText: 'اضغط على ♥ لحفظ عنوان هنا.', emptyFavButton: 'عرض كل العناوين',
    emptyTitle: 'لا شيء في القائمة حاليًا.', emptyText: 'جرّب بحثًا آخر أو وسّع المنطقة أو غيّر عوامل التصفية.', emptyButton: 'إعادة ضبط التصفية',
    footer: 'صُنع بـ <span>♥</span> وكثير من الشهية.',

    mapAria: 'خريطة المطاعم', mapFallback: 'تعذّر تحميل الخريطة. تحقّق من الاتصال بالإنترنت؛ القائمة تبقى متاحة.',
    exploring: 'أنت تستكشف', cityLabel: 'اختر المدينة',
    legend: '= عرض متوفّر', mapCaption: 'خريطة الذوّاقة', mapCaptionSmall: 'اضغط على علامة لعرض التفاصيل',
    locate: 'تحديد موقعي', searchArea: 'ابحث في هذه المنطقة', youAreHere: 'أنت هنا',
    viewSwitchAria: 'تغيير العرض', viewList: 'القائمة', viewMap: 'الخريطة',

    favAdded: 'تمت إضافة {name} إلى المفضّلة ♥', favRemoved: 'تمت إزالة {name} من المفضّلة',
    surprisePick: '🎲 الصدفة اختارت: {name}!', noSurprise: 'لا توجد عناوين للاختيار مع هذه التصفية.',
    mapUnavailable: 'الخريطة غير متاحة حاليًا.',
    geoUnsupported: 'تحديد الموقع غير متاح على هذا الجهاز.', geoSearching: '📍 جارٍ تحديد موقعك…',
    geoFound: 'تم العثور على موقعك! المسافات محسوبة في خط مستقيم.', geoOutside: 'الخدمة غير متوفرة بعد في منطقتك. المدن المتاحة: {cities}.',
    geoDenied: 'اسمح بتحديد الموقع في المتصفح لاستعمال هذه الميزة.', geoUnavailable: 'موقعك غير متاح مؤقتًا.', geoTimeout: 'انتهت مهلة تحديد الموقع. أعد المحاولة.', geoError: 'تعذّر تحديد موقعك.',
    demoContact: 'نسخة تجريبية: الأرقام وهمية ولن يتم أي اتصال.', linkCopied: 'تم نسخ الرابط 🔗', shareFail: 'المشاركة غير ممكنة على هذا الجهاز.',
    cityChanged: 'مرحبًا بك في {city}!', zoneResults: '{n} عنوان في هذه المنطقة',

    seeDetails: 'عرض بطاقة {name}', addFav: 'إضافة إلى المفضّلة', removeFav: 'إزالة من المفضّلة',
    ratingAria: 'التقييم {rating} من 5', reviews: '{n} تقييم', promoAvailable: 'عرض متوفّر',
    openUntil: 'مفتوح · حتى {time}', closingSoon: 'يغلق قريبًا · {time}', opensAt: 'مغلق · يفتح على {time}', opensTomorrow: 'مغلق · يفتح غدًا على {time}', opensDay: 'مغلق · يفتح {day} على {time}', noHours: 'أوقات العمل غير متوفرة', open24: 'مفتوح 24/24',
    walk: '{n} دقيقة مشيًا',

    details: 'عرض البطاقة', go: 'الاتجاهات ↗', close: 'إغلاق',
    hours: 'أوقات العمل', today: 'اليوم', closed: 'مغلق', ramadanHours: '🌙 أوقات خاصة برمضان',
    specialties: 'الأطباق المميّزة', servicesTitle: 'الخدمات', address: 'العنوان', avgPrice: 'متوسط السعر', perPerson: '/ للشخص', distance: 'المسافة',
    directions: 'الاتجاهات', waze: 'Waze', call: 'اتصال', whatsapp: 'واتساب', share: 'مشاركة', showOnMap: 'عرض على الخريطة', report: 'الإبلاغ عن خطأ',
    shareText: '{name} — {category} في {area}. وجدته على miette:',

    suggestTitle: 'اقترح عنوانًا', reportTitle: 'الإبلاغ عن خطأ',
    suggestIntro: 'تعرف عنوانًا جيدًا أو أنت صاحب مطعم؟ التسجيل مجاني خلال فترة الإطلاق.',
    reportIntro: 'أوقات العمل، الهاتف، إغلاق نهائي… ساعدنا على تحديث المعلومات.',
    fieldName: 'اسم المكان', fieldCity: 'المدينة', fieldArea: 'الحيّ / العنوان', fieldCategory: 'نوع المطبخ', fieldPhone: 'الهاتف (اختياري)', fieldMessage: 'الرسالة', fieldOwner: 'أنا المسيّر / المالك',
    submit: 'إرسال', cancel: 'إلغاء', sent: 'شكرًا! سيتم فتح تطبيق المراسلة لإتمام الإرسال.',
    mailSubjectSuggest: 'اقتراح عنوان جديد', mailSubjectReport: 'تصحيح بطاقة'
  }
};



