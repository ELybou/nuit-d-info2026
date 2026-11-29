# Le Mur

Application de partage de messages en direct, construite avec Next.js, TypeScript, Prisma et MySQL.

## Prérequis

- Node.js 20+
- MySQL 8+ avec une base `le_mur`

Crée la base si elle n'existe pas :

```sql
CREATE DATABASE le_mur CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## Installation

1. Copier `.env.example` vers `.env` puis renseigner l'URL de connexion MySQL dans `DATABASE_URL`.
2. Installer les dépendances : `npm install`
3. Générer le client Prisma et créer/mettre à jour la table : `npm run db:push`
4. Démarrer en développement : `npm run dev`

La page est disponible sur `http://localhost:3000`.

## API

- `GET /api/messages?page=1&limit=20` — messages récents (maximum 50 par page) et total.
- `POST /api/messages` — publication `{ "firstname": "...", "content": "..." }`.
- `GET /api/messages/count` — nombre total de messages.

Le navigateur vérifie la liste toutes les 15 secondes. La publication est limitée à 5 requêtes par adresse IP et par minute par instance. Pour un déploiement multi-instance, remplacez cette limitation en mémoire par un stockage partagé. Les en-têtes IP utilisés doivent provenir du proxy de confiance du déploiement.

## Déploiement

Les handlers de base de données utilisent le runtime Node.js et nécessitent une connexion MySQL accessible depuis le serveur. Cloudflare Workers ne prend pas en charge directement tous les adaptateurs MySQL traditionnels ; choisir un fournisseur MySQL joignable via le réseau ou un adaptateur compatible Prisma avant de déployer, puis configurer `DATABASE_URL` comme variable secrète.
