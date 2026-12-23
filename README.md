# miette — Le guide gourmand de quartier

« Dans cette zone, quels sont les choix pour manger ? » — miette répond en une carte et une liste : ce qui est **ouvert maintenant**, à **quel prix**, **à quelle distance**, avec **livraison / terrasse / familial…**, et les **bons plans** du moment.

> Démo : toutes les adresses, notes, téléphones et promotions sont **fictifs**.

## Fonctionnalités

| Besoin de l'utilisateur | Réponse dans l'app |
|---|---|
| Où manger dans cette zone ? | Carte gratuite (Leaflet + OpenStreetMap), bouton **« Rechercher dans cette zone »** après déplacement de la carte |
| Plusieurs villes | Sélecteur de ville (Paris, Grand Tunis, Sousse) ; détection automatique de la ville la plus proche via la géolocalisation |
| C'est ouvert maintenant ? | Statut en direct (*Ouvert · jusqu'à 23:00*, *Ferme bientôt*, *Ouvre demain à 12:00*) calculé **dans le fuseau horaire de la ville**, gestion des horaires après minuit, filtre **« Ouvert »** |
| Ramadan | Horaires spéciaux (`ramadanHours`) appliqués automatiquement pendant la période configurée |
| Mon budget | Prix moyen par personne dans la devise locale (€, DT) + filtre budget |
| Mes contraintes | Filtres de services : livraison, à emporter, terrasse, familial, sans alcool, options végé, Wi-Fi, climatisé, parking, carte bancaire, PMR |
| Je cherche un plat | La recherche porte aussi sur les spécialités (« lablabi », « couscous », « ramen »…) |
| Le plus proche / le mieux noté / le moins cher | Tri : recommandés (ouverts d'abord), distance, note, prix |
| Contacter / y aller | Fiche complète : itinéraire Google Maps **et Waze**, appel, **WhatsApp**, partage (lien direct vers la fiche), horaires de la semaine |
| Pas d'idée | « Surprends-moi » 🎲 : tirage au sort animé parmi les résultats |
| Garder mes adresses | Favoris enregistrés dans le navigateur |
| Faire grandir la base | « Ajouter une adresse » et « Signaler une erreur » → message pré-rempli envoyé par e-mail ou WhatsApp |
| Arabe / français | Interface bilingue avec passage en **droite-à-gauche** (RTL) |
| Mobile, connexion instable | Bascule Liste / Carte, application **installable (PWA)**, consultation hors ligne de l'interface |

Accessibilité : lien d'évitement, focus visibles, navigation clavier, `Ctrl/⌘ K` pour chercher, respect de `prefers-reduced-motion`.

## Lancer l'application

```sh
python -m http.server 8000
```

Puis ouvrir <http://localhost:8000>. Aucune dépendance ni clé API. La géolocalisation et le mode installable nécessitent `localhost` ou HTTPS.

Liens utiles : `?city=tunis`, `?city=sousse`, `?lang=ar`, `?city=tunis&r=dar-jasmin` (ouvre directement une fiche).

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page |
| `styles.css` | Design (Fraunces + Inter + IBM Plex Sans Arabic), responsive, RTL |
| `data.js` | **Données** : configuration, villes, catégories, services, restaurants |
| `i18n.js` | Textes de l'interface FR / AR |
| `app.js` | Logique : filtres, horaires, carte, fiche, formulaires |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Application installable / hors ligne |
| `illustrations.svg` | Illustrations des adresses parisiennes (les autres utilisent une pastille emoji) |
| `backup-v1/`, `backup-v2/` | Versions précédentes |

## Configuration (`data.js` → `APP_CONFIG`)

- `demo: true` : les boutons Appeler / WhatsApp sont simulés. Passer à `false` avec de vraies données.
- `contact.email` / `contact.whatsapp` : destinataire des propositions d'adresses (WhatsApp prioritaire s'il est renseigné, format `216XXXXXXXX`).
- `ramadan` : périodes de Ramadan (à mettre à jour chaque année).

## Schéma des données (un restaurant)

```js
{
  id: 'dar-jasmin', city: 'tunis', name: 'Dar Jasmin',
  category: 'tunisian', emoji: '🥘', logo: 'DJ', color: '#2f6f8f', art: false,
  rating: 4.8, reviews: 214, badge: 'Maison d’hôtes', offer: 'Thé à la menthe offert',
  neighborhood: 'Médina', address: '…', lat: 36.7983, lng: 10.1712,
  priceLevel: 2, avgPrice: 35,                 // niveau 1-3 + prix moyen / pers. dans la devise de la ville
  phone: '+216 71 000 001', whatsapp: true,
  hours: weekly([['12:00','16:00'], ['19:00','23:00']], { 0: [] }),   // 0 = dimanche fermé
  ramadanHours: weekly([['18:00','23:30']]),   // facultatif
  services: ['dine-in', 'family', 'no-alcohol'],
  specialties: ['Couscous à l’agneau', 'Mloukhia']
}
```

Ce format correspond directement à une table de base de données ou à une réponse d'API : le passage en production consiste à remplacer le tableau `restaurants` par un `fetch()`.

## Pour aller en production

Voir **[ROADMAP-TUNISIE.md](ROADMAP-TUNISIE.md)** : sources de données, back-office restaurateurs, modèle économique, paiement, aspects légaux et plan de lancement en Tunisie.

