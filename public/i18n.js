/* ==========================================================================
   Textes de l'interface (français).
   Pour ajouter une langue plus tard : dupliquer le bloc « fr », traduire,
   puis ajouter son code dans LANGS. Les variables s'écrivent {nom}.
   ========================================================================== */

const LANGS = { fr: { locale: 'fr-FR' } };

const I18N = {
  fr: {
    pageTitle: 'miette — On mange quoi ?',
    skip: 'Aller directement aux restaurants',
    tagline: 'Le guide gourmand <em>de quartier</em>',
    demo: '✳ Démo',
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
    hours: 'Horaires', today: 'Aujourd’hui', closed: 'Fermé',
    specialties: 'Spécialités', servicesTitle: 'Sur place', address: 'Adresse', avgPrice: 'Prix moyen', perPerson: '/ pers.', distance: 'Distance',
    directions: 'Itinéraire', waze: 'Waze', call: 'Appeler', whatsapp: 'WhatsApp', share: 'Partager', showOnMap: 'Voir sur la carte', report: 'Signaler une erreur',
    shareText: '{name} — {category} à {area}. Trouvé sur miette :',

    suggestTitle: 'Proposer une adresse', reportTitle: 'Signaler une erreur',
    suggestIntro: 'Vous connaissez une bonne adresse ou vous êtes restaurateur ? Référencement gratuit pendant le lancement.',
    reportIntro: 'Horaires, téléphone, fermeture définitive… Aidez-nous à garder les infos à jour.',
    fieldName: 'Nom du lieu', fieldCity: 'Ville', fieldArea: 'Quartier / adresse', fieldCategory: 'Type de cuisine', fieldPhone: 'Téléphone (facultatif)', fieldMessage: 'Message', fieldOwner: 'Je suis le gérant / propriétaire',
    submit: 'Envoyer', cancel: 'Annuler', sent: 'Merci ! Votre messagerie s’ouvre pour finaliser l’envoi.',
    sentApi: 'Merci ! Votre message a bien été transmis à l’équipe miette 💌',
    mailSubjectSuggest: 'Nouvelle adresse proposée', mailSubjectReport: 'Correction d’une fiche',

    proSpace: 'Espace pro', proSpaceTitle: 'Vous êtes restaurateur ? Gérez votre fiche',
    loading: 'On dresse la table…', loadErrorTitle: 'Impossible de charger les adresses.', loadErrorText: 'Vérifiez votre connexion puis réessayez.', retry: 'Réessayer',
    photos: 'Photos', newPlace: 'Nouveau', promosTitle: 'Bons plans', promoUntil: 'jusqu’au {date}', promoNotToday: 'pas aujourd’hui',
    menuTitle: 'La carte',
    tag_veggie: 'Végétarien', tag_vegan: 'Vegan', tag_spicy: 'Épicé', 'tag_gluten-free': 'Sans gluten', tag_new: 'Nouveauté', tag_chef: 'Suggestion du chef', tag_halal: 'Halal'
  }
};



