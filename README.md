# miette — POC de découverte de restaurants

Une petite application web de découverte de restaurants sur une carte interactive : recherche par nom, quartier ou spécialité, filtre des promotions, favoris enregistrés dans le navigateur, géolocalisation et itinéraires.

## Direction artistique

Style « moderne classique » : typographie éditoriale (Fraunces pour les titres, Inter pour l’interface), palette vert forêt et terracotta, surfaces blanches, bordures fines, ombres douces et carte plein cadre. Interactions clés :

- **Surprends-moi** 🎲 : une roulette parcourt la sélection et tire une adresse au hasard.
- **Bandeau des bons plans** défilant (cliquable, se met en pause au survol).
- **Accroche selon l’heure** (« On mange quoi ce midi / ce soir ? »).
- **Filtre favoris**, réinitialisation des filtres en un clic, raccourci `Ctrl/⌘ K`, `Échap` pour vider la recherche.
- **Mobile** : bascule Liste / Carte flottante, envies défilables au doigt.
- Accessibilité : lien d’évitement, focus visibles, respect de `prefers-reduced-motion`.

L’ancienne version est conservée dans `backup-v1/`.

## Lancer l’application

Depuis ce dossier, avec Python installé :

```sh
python -m http.server 8000
```

Ouvrir ensuite <http://localhost:8000>. Aucune installation de dépendances ni clé API n’est nécessaire. Les illustrations sont intégrées ; une connexion Internet reste requise pour la carte et les polices. La géolocalisation nécessite l’autorisation du navigateur et un contexte sécurisé (`localhost` ou HTTPS).

## À propos de la démo

Les restaurants, leurs noms, logos typographiques, notes, adresses et promotions sont **fictifs**. Le jeu de données couvre uniquement Paris ; si la position détectée est à plus de 30 km, la carte reste centrée sur Paris. Les distances affichées sont calculées à vol d’oiseau. Les images sont illustratives. Les favoris sont conservés localement dans le navigateur, sans compte utilisateur.

Pour une version de production, remplacer les données dans `app.js` par une source autorisée et à jour, gérer les comptes et les promotions côté serveur, et vérifier les conditions d’utilisation des fournisseurs de cartes et d’images.
