# miette — Le guide gourmand de quartier

« Dans cette zone, quels sont les choix pour manger ? » — miette répond en une carte et une liste : ce qui est **ouvert maintenant**, à **quel prix**, **à quelle distance**, avec **livraison / terrasse / familial…**, et les **bons plans** du moment.

> Démo : toutes les adresses, notes, téléphones et promotions sont **fictifs**.

## Fonctionnalités

| Besoin de l'utilisateur | Réponse dans l'app |
|---|---|
| Où manger dans cette zone ? | Carte gratuite (Leaflet + OpenStreetMap), bouton **« Rechercher dans cette zone »** après déplacement de la carte |
| Plusieurs villes | Sélecteur de ville (Paris, Luxembourg, Bruxelles) ; détection automatique de la ville la plus proche via la géolocalisation |
| C'est ouvert maintenant ? | Statut en direct (*Ouvert · jusqu'à 23:00*, *Ferme bientôt*, *Ouvre demain à 12:00*) calculé **dans le fuseau horaire de la ville**, gestion des horaires après minuit, filtre **« Ouvert »** |
| Mon budget | Prix moyen par personne + filtre budget (€, €€, €€€) |
| Mes contraintes | Filtres de services : livraison, à emporter, terrasse, familial, sans alcool, options végé, Wi-Fi, climatisé, parking, carte bancaire, PMR |
| Je cherche un plat | La recherche porte aussi sur les spécialités (« moules », « judd », « gaufre », « ramen »…) |
| Le plus proche / le mieux noté / le moins cher | Tri : recommandés (ouverts d'abord), distance, note, prix |
| Contacter / y aller | Fiche complète : itinéraire Google Maps **et Waze**, appel, **WhatsApp**, partage (lien direct vers la fiche), horaires de la semaine |
| Pas d'idée | « Surprends-moi » 🎲 : tirage au sort animé parmi les résultats |
| Garder mes adresses | Favoris enregistrés dans le navigateur |
| Faire grandir la base | « Ajouter une adresse » et « Signaler une erreur » → message pré-rempli envoyé par e-mail ou WhatsApp |
| Mobile, connexion instable | Bascule Liste / Carte, application **installable (PWA)**, consultation hors ligne de l'interface |

Accessibilité : lien d'évitement, focus visibles, navigation clavier, `Ctrl/⌘ K` pour chercher, respect de `prefers-reduced-motion`.

## Lancer l'application

```sh
python -m http.server 8000
```

Puis ouvrir <http://localhost:8000>. Aucune dépendance ni clé API. La géolocalisation et le mode installable nécessitent `localhost` ou HTTPS.

Liens utiles : `?city=luxembourg`, `?city=bruxelles`, `?city=bruxelles&r=petit-estaminet` (ouvre directement une fiche).

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page |
| `styles.css` | Design (Fraunces + Inter), responsive |
| `data.js` | **Données** : configuration, villes, catégories, services, restaurants |
| `i18n.js` | Textes de l'interface (français ; structure prête pour d'autres langues) |
| `app.js` | Logique : filtres, horaires, carte, fiche, formulaires |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Application installable / hors ligne |
| `illustrations.svg` | Illustrations des adresses parisiennes (les autres utilisent une pastille emoji) |
| `backup-v1/`, `backup-v2/` | Versions précédentes (non versionnées) |

## Configuration (`data.js` → `APP_CONFIG`)

- `demo: true` : les boutons Appeler / WhatsApp sont simulés. Passer à `false` avec de vraies données.
- `contact.email` / `contact.whatsapp` : destinataire des propositions d'adresses (WhatsApp prioritaire s'il est renseigné, format international sans « + »).

Ajouter une ville : une entrée dans `CITIES` (centre, zoom, rayon, fuseau horaire, devise) puis des restaurants avec `city: '<id>'`.

## Schéma des données (un restaurant)

```js
{
  id: 'petit-estaminet', city: 'bruxelles', name: 'Le Petit Estaminet',
  category: 'belgian', emoji: '🦪', logo: 'PE', color: '#8b3a2f', art: false,
  rating: 4.7, reviews: 527, badge: 'Cuisine belge', offer: '−10% le midi en semaine',
  neighborhood: 'Sainte-Catherine', address: '…', lat: 50.8510, lng: 4.3480,
  priceLevel: 2, avgPrice: 30,                 // niveau 1-3 + prix moyen / pers. dans la devise de la ville
  phone: '+32 2 000 00 01', whatsapp: false,
  hours: weekly([['12:00','15:00'], ['18:30','23:00']], { 1: [] }),   // 1 = lundi fermé
  services: ['dine-in', 'terrace', 'family', 'card'],
  specialties: ['Moules-frites', 'Carbonnade flamande']
}
```

Ce format correspond directement à une table de base de données ou à une réponse d'API : le passage en production consiste à remplacer le tableau `restaurants` par un `fetch()`.

## Pour aller en production

- Base de données + API (ex. Supabase avec PostGIS pour les requêtes « dans cette zone »), espace restaurateur pour gérer horaires et bons plans.
- Tuiles de carte via un fournisseur (MapTiler, Stadia, Carto) : les serveurs OSM publics ne sont pas prévus pour un fort trafic.
- Mentions légales, politique de confidentialité (RGPD) et consentement des restaurants pour l'affichage de leurs informations.
- La réflexion initiale sur un marché tunisien reste disponible dans [ROADMAP-TUNISIE.md](ROADMAP-TUNISIE.md).

