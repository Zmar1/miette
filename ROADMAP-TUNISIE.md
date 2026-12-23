# Exploiter miette en Tunisie — feuille de route

Le cœur du produit : **« Je suis ici (ou je regarde cette zone) : où manger, maintenant, selon mon budget ? »**
Le POC est déjà prêt pour la Tunisie : Grand Tunis et Sousse, dinars (DT), fuseau `Africa/Tunis`, horaires de Ramadan, WhatsApp, Waze, arabe en RTL, critères « familial » et « sans alcool ».

---

## 1. Ce que veulent les utilisateurs tunisiens (à valider sur le terrain)

| Constat | Ce que ça implique dans l'app |
|---|---|
| Le contact passe surtout par **téléphone et WhatsApp** | Boutons Appeler / WhatsApp bien visibles (✅ fait) ; plus tard, compter les clics pour montrer la valeur aux restaurateurs |
| Les **adresses sont imprécises** (« en face de la pharmacie… ») | Coordonnées GPS obligatoires + champ `landmark` (repère) à ajouter |
| **Ramadan**, couscous du vendredi, saison estivale sur la côte | Horaires Ramadan (✅ fait), mise en avant saisonnière (Hammamet, Sousse, Monastir, Djerba) |
| Recherche en **derja écrite en latin** (« lablebi », « mlewi », « kafteji ») | Ajouter un dictionnaire de synonymes et de translittérations dans la recherche |
| Familles : critères **familial**, **sans alcool**, **parking**, **climatisé** | Filtres présents (✅ fait) |
| Paiement majoritairement en **espèces** | Afficher clairement « carte bancaire acceptée » (✅ fait) |
| Smartphones Android d'entrée de gamme, data mobile | App légère, installable, interface disponible hors ligne (✅ fait) ; éviter les images trop lourdes |
| Usage massif de **Facebook / Instagram / TikTok** | Liens partageables vers chaque fiche (✅ fait) ; aperçus Open Graph par fiche (à faire côté serveur) |
| Les prix se notent en dinars et millimes (12,500 DT) | Prévoir l'affichage avec millimes si besoin |

## 2. Les données : le vrai chantier

1. **Amorçage à partir d'OpenStreetMap** (gratuit) : extraction via Overpass des `amenity=restaurant|cafe|fast_food` en Tunisie. La licence ODbL impose de citer la source et de partager les améliorations apportées à la base.
2. **Collecte sur le terrain** dans une zone pilote : photos, horaires, prix moyen, spécialités, téléphone, WhatsApp. Compter environ 150 à 300 adresses pour une zone crédible.
3. **Contributions** : le formulaire « Ajouter une adresse / Signaler une erreur » existe déjà. Il faudra ensuite une file de modération.
4. **Espace restaurateur** : le gérant revendique sa fiche, met à jour ses horaires et publie ses bons plans.
5. ⚠️ **Ne pas copier les données Google Maps** (fiches, avis, photos) : c'est interdit par les conditions de Google Places.

## 3. Architecture technique cible

| Brique | Proposition (offres gratuites au départ) |
|---|---|
| Front | Ce projet (HTML/CSS/JS), hébergé sur Cloudflare Pages, Netlify ou Vercel |
| Base de données + API | **Supabase** (PostgreSQL + **PostGIS** pour les requêtes « dans cette zone » et « autour de moi »), ou Firebase |
| Comptes | Supabase Auth : restaurateurs (connexion par téléphone ou e-mail), plus tard utilisateurs |
| Back-office | Interface d'administration Supabase au début, puis un petit tableau de bord dédié |
| Photos | Stockage Supabase ou Cloudinary, avec compression |
| Carte | Leaflet + tuiles **MapTiler / Stadia / Carto** en production (les serveurs OSM publics ne supportent pas un fort trafic) ; regroupement des marqueurs (`Leaflet.markercluster`) au-delà d'une centaine d'adresses |
| Référencement (SEO) | Pages statiques générées par ville, catégorie et restaurant (ex. « lablabi La Marsa ») |
| Statistiques | Plausible ou Umami, respectueux de la vie privée |
| Nom de domaine | `.tn` / `.com.tn`, réservé via un registrar agréé par l'ATI |

Le schéma de `data.js` est déjà celui d'une table `restaurants` : la migration consiste à remplacer le tableau par un `fetch('/api/restaurants?bbox=…')`.

## 4. Modèle économique (hypothèses à tester)

1. **Fiche gratuite** pour tous les restaurants : c'est ce qui construit le catalogue.
2. **Offre « Pro » mensuelle** : photos, menu, badge vérifié, statistiques (vues, appels, clics WhatsApp et itinéraire), réponses aux avis.
3. **Mise en avant payante** : bons plans sponsorisés dans le bandeau, position prioritaire dans une zone ou une catégorie.
4. **Plus tard** : réservation, commande à emporter, commission. Pour la livraison, s'associer à Glovo ou à des acteurs locaux plutôt que les concurrencer.
5. **Paiement** des abonnements via des solutions tunisiennes : Konnect, Flouci, ClicToPay, D17. Vérifier les conditions de chacune.

## 5. Juridique et administratif (à valider avec un professionnel)

- **Données personnelles** : loi organique n° 2004-63 et déclaration auprès de l'**INPDP** dès qu'il y a des comptes, des numéros de téléphone ou des statistiques nominatives.
- **Structure** : statut d'auto-entrepreneur ou société ; regarder le **label Startup Act** et ses avantages.
- Mentions légales, CGU, politique de confidentialité, règles de modération des avis.
- Faire valider par écrit le consentement des restaurants à l'affichage de leurs informations et photos.

## 6. Plan de lancement

| Phase | Contenu | Indicateur de réussite |
|---|---|---|
| **0 — POC** (actuel) | Démo cliquable FR/AR, données fictives | Retours de 10 à 20 personnes et de 5 restaurateurs |
| **1 — Pilote** (1 zone : La Marsa, Lac 2 ou Ennasr) | 150 à 300 vraies adresses, Supabase, domaine, page Instagram | 1 000 visiteurs par mois, 30 % reviennent |
| **2 — Restaurateurs** | Revendication des fiches, gestion des bons plans, statistiques | 50 fiches revendiquées |
| **3 — Monétisation** | Offre Pro et mise en avant | 10 à 20 abonnés payants |
| **4 — Extension** | Sousse, Sfax, Nabeul-Hammamet, Monastir, Djerba (pic estival) | Couverture des grandes villes |

## 7. Prochaines évolutions techniques déjà identifiées

- [ ] Champ `landmark` (repère) et `menu` (plats et prix) dans le schéma
- [ ] Synonymes derja et translittérations dans la recherche
- [ ] Avis utilisateurs avec modération
- [ ] Photos réelles (remplacer les pastilles emoji)
- [ ] Contenu des fiches en arabe (champs `name_ar`, `specialties_ar`)
- [ ] Notifications de bons plans (PWA push) avec consentement explicite
- [ ] Mode « Ramadan » visible : compte à rebours avant l'iftar et adresses ouvertes pour le shour

