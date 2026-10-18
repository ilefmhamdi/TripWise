# TripWise AI — Frontend

Interface web responsive de TripWise AI, construite avec **React 19, TypeScript, Vite et Tailwind CSS**. Le frontend communique avec une API REST Spring Boot quand le mode mock est désactivé ; le mode démo permet de parcourir les fonctionnalités sans backend.

## Fonctionnalités côté frontend

- Inscription et connexion avec gestion des rôles et des routes protégées.
- Espace voyageur avec raccourcis et résumé du voyage sélectionné.
- Planification et comparaison de trois stratégies : Smart Saver, Balanced Trip et Premium Escape.
- Itinéraire jour par jour, suivi du budget, simulateur TripTwin et Travel Rescue.
- Sauvegarde locale des voyages en mode démo, ou via l'API en mode connecté.
- Export imprimable de l'itinéraire (choisir « Enregistrer au format PDF » dans la boîte de dialogue d'impression).
- Voyage de groupe, partage des dépenses, carnet de voyage, profil, abonnements simulés et TripMiles.
- Espace d'administration réservé au rôle ADMIN.

> **Transparence :** les tarifs et les recommandations du mode démo sont synthétiques. Ils ne constituent ni des prix en temps réel ni des disponibilités confirmées. Les opérations de sécurité, les rôles et les droits d'abonnement doivent être validés côté backend.

## Prérequis

- Node.js compatible avec les versions définies dans `package.json`.
- npm.
- Backend Spring Boot facultatif pour le mode démo.

## Installation et lancement

```bash
npm install
npm run dev
```

Vite affiche l'adresse locale à ouvrir dans le navigateur.

## Configuration

Copier `.env.example` vers `.env.local` si nécessaire :

```dotenv
VITE_API_BASE_URL=/api
VITE_USE_MOCK=true
```

- `VITE_USE_MOCK=true` : utilise les données de démonstration et le stockage local du navigateur.
- `VITE_USE_MOCK=false` : appelle l'API définie par `VITE_API_BASE_URL`. Les routes attendues sont documentées dans les services `src/services/` ; elles doivent correspondre au contrat OpenAPI du backend.

Ne jamais placer de clé secrète dans une variable `VITE_*` : ces variables sont intégrées au bundle client.

## Vérifications

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Organisation du code

- `src/pages/` : pages et parcours utilisateur.
- `src/components/` : composants partagés et mise en page.
- `src/features/trip/` : moteur de démonstration, état du voyage et onglets itinéraire/budget/TripTwin/Travel Rescue.
- `src/features/group-travel/` : calcul de partage des dépenses.
- `src/features/loyalty/` : niveaux TripMiles.
- `src/services/` : couche d'accès API et mode mock.
- `src/types/` : contrats TypeScript.

## Limites connues du prototype

- Le moteur de recommandation local est une simulation déterministe, pas un modèle ML entraîné.
- L'export PDF passe par l'impression du navigateur.
- Paiement, réservation réelle, alertes de prix et disponibilité temps réel ne sont pas activés.
- Le backend reste la source d'autorité pour l'authentification, les autorisations, les abonnements et les données sensibles.
