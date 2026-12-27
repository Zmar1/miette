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
| Faire grandir la base | « Ajouter une adresse » et « Signaler une erreur » → demande envoyée à l'équipe (onglet **Demandes** de l'administration) |
| Photos, carte, bons plans | Galerie photos, carte des plats (prix, étiquettes végé / épicé…), promotions avec jours et dates de validité — saisies par les restaurateurs |
| Mobile, connexion instable | Bascule Liste / Carte, application **installable (PWA)**, consultation hors ligne de l'interface |

Accessibilité : lien d'évitement, focus visibles, navigation clavier, `Ctrl/⌘ K` pour chercher, respect de `prefers-reduced-motion`.

## Lancer l'application

Prérequis : **Node.js 22.13 ou plus récent** (la base SQLite intégrée `node:sqlite` est utilisée, aucune base à installer).

```sh
npm install
npm start
```

| Adresse | Pour qui |
|---|---|
| <http://localhost:3000/> | Le guide public |
| <http://localhost:3000/pro/> | **Espace pro** : les restaurateurs gèrent leur fiche |
| <http://localhost:3000/admin/> | **Administration** : l'équipe miette gère tout |

Au premier lancement, la base `data/miette.db` est créée et remplie avec les adresses de démo, ainsi que deux comptes :

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@miette.local` | `admin-miette` (changement demandé à la 1re connexion) |
| Restaurateur (Basilico, Chez Nona) | `pro@miette.local` | `pro-miette` |

`npm run dev` relance le serveur à chaque modification. Liens utiles : `?city=luxembourg`, `?city=bruxelles&r=petit-estaminet` (ouvre directement une fiche).

## Espace pro (restaurateurs)

Pensé pour être utilisé sans formation, aussi sur téléphone :

- **Inscription libre** (désactivable) puis, au choix, **revendiquer** une fiche existante (validée par l'équipe) ou **créer** la sienne (publiée après vérification).
- **Tableau de bord** : statut de la fiche, jauge de complétude avec les prochaines étapes, vues et clics (appel, itinéraire, site) sur 30 jours.
- **Ma fiche** : nom, accroche, description, emoji / logo avec aperçu en direct, adresse avec carte et épingle déplaçable, contact, prix, services, spécialités.
- **Horaires** : modèles en un clic (« Midi & soir »…), plusieurs plages par jour, « copier partout », service après minuit.
- **Photos** : glisser-déposer de plusieurs photos (redimensionnées automatiquement), choix de la couverture, ordre, légendes.
- **La carte** : rubriques et plats, prix, photo, étiquettes (végétarien, épicé, sans gluten…), plat « indisponible » en un clic.
- **Promotions** : modèles (happy hour, dessert offert…), jours et dates de validité, aperçu tel qu'affiché sur la carte.
- Plusieurs restaurants par compte (sélecteur), barre « Modifications non enregistrées » et alerte avant de quitter une page modifiée.

## Administration

- **Tableau de bord** : chiffres clés, fiches à valider (publication en un clic), dernières demandes, fiches les plus vues, journal d'activité.
- **Restaurants** : recherche et filtres, création, édition complète (mêmes écrans que l'espace pro) + onglet **Gestion** : statut (en ligne / en attente / masquée), restaurateur associé, note et avis, suppression.
- **Demandes** : propositions d'adresses (création de la fiche pré-remplie), signalements d'erreur, demandes de gestion (accorder / refuser).
- **Promotions** : toutes les offres, filtrables, activables / désactivables.
- **Utilisateurs** : comptes admin et restaurateurs, restaurants gérés, mot de passe provisoire généré et identifiants prêts à transmettre, désactivation.
- **Référentiels** : villes (carte, fuseau horaire, devise, libellés de prix), types de cuisine, services.
- **Paramètres** : ville par défaut, mode démo, inscriptions ouvertes ou non, contact de secours.

## Organisation des fichiers

| Chemin | Rôle |
|---|---|
| `public/` | Site public : `index.html`, `styles.css`, `app.js`, `i18n.js`, `sw.js` (PWA), icônes et illustrations |
| `public/backoffice/` | Espace pro et administration (une seule application, ES modules sans build) : `main.js` (connexion, navigation, pages pro), `admin.js`, `editor.js` (écrans d'édition partagés), `core.js` (composants), `backoffice.css` |
| `server/index.js` | Serveur Express : sécurité (CSP, en-têtes), fichiers statiques, routes |
| `server/routes/` | API : `public` (données du site, demandes, statistiques), `auth`, `restaurants` (espace pro + admin), `admin` |
| `server/db.js`, `repo.js`, `validate.js` | Schéma SQLite, accès aux données, validation des saisies |
| `server/auth.js`, `uploads.js` | Sessions et mots de passe (scrypt), envoi et contrôle des images |
| `server/seed.js`, `seed-data.js` | Remplissage initial (adresses de démo, comptes) |
| `data/` | **Données** : base `miette.db` et photos envoyées (`uploads/`) — non versionné, à sauvegarder |

## Configuration

Variables d'environnement (toutes facultatives) :

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | Port HTTP | `3000` |
| `DATA_DIR` | Dossier des données (base + photos) | `./data` |
| `DB_FILE` | Chemin de la base SQLite | `$DATA_DIR/miette.db` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Compte administrateur créé au premier lancement | `admin@miette.local` / `admin-miette` |
| `NODE_ENV=production` | Cookies de session `Secure` (HTTPS obligatoire) | — |
| `TRUST_PROXY` | À renseigner derrière un proxy (ex. `1`) pour l'IP et le HTTPS | — |

Les réglages du site (mode démo, contact, inscriptions, ville par défaut) et les référentiels se modifient dans l'administration. Pour repartir des données de démo : arrêter le serveur et supprimer `data/`.

## API (résumé)

Toutes les réponses sont en JSON. Les requêtes d'écriture doivent envoyer l'en-tête `X-Requested-With: miette` (protection CSRF) ; l'authentification se fait par cookie de session `HttpOnly`.

| Préfixe | Accès | Contenu |
|---|---|---|
| `GET /api/public/data` | public | Configuration, villes, catégories, services, fiches publiées (photos, carte, promos du jour) |
| `POST /api/public/submissions`, `/api/public/track` | public | Propositions / signalements (limités, anti-spam), statistiques de vues et clics |
| `/api/auth/*` | public / connecté | `login`, `logout`, `register`, `me` (lecture / modification du profil), `password`, `config` |
| `/api/restaurants/*` | restaurateur (ses fiches) ou admin | Fiche, horaires, photos, carte, promotions, statistiques, revendication |
| `/api/admin/*` | admin | Tableau de bord, utilisateurs, demandes, promotions, référentiels, paramètres, activité |

## Déployer une démo (Render)

Le fichier `render.yaml` décrit le service. Poussez le dépôt sur GitHub puis, sur <https://dashboard.render.com>, choisissez **New → Blueprint** et sélectionnez le dépôt : Render installe, lance et fournit une URL HTTPS (`/`, `/pro/`, `/admin/`). Chaque `git push` redéploie automatiquement.

Offre gratuite : mise en veille après 15 min d'inactivité (premier chargement ~30 s) et données réinitialisées à chaque redémarrage — les adresses et comptes de démo sont recréés. Pour conserver les données, passer à une offre payante avec un disque monté sur `/var/data` et `DATA_DIR=/var/data`.

## Pour aller en production

- Changer le mot de passe administrateur (ou définir `ADMIN_PASSWORD` avant le premier lancement), désactiver le **mode démo** dans Paramètres.
- Servir derrière un proxy HTTPS (Nginx, Caddy…) avec `NODE_ENV=production` et `TRUST_PROXY=1`.
- Sauvegarder régulièrement le dossier `data/` (base + photos).
- Tuiles de carte via un fournisseur (MapTiler, Stadia, Carto) : les serveurs OSM publics ne sont pas prévus pour un fort trafic.
- Mentions légales, politique de confidentialité (RGPD) et consentement des restaurants pour l'affichage de leurs informations.
- La réflexion initiale sur un marché tunisien reste disponible dans [ROADMAP-TUNISIE.md](ROADMAP-TUNISIE.md).