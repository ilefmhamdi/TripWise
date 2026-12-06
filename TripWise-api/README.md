# TripWise API

Backend Node.js + TypeScript du projet TripWise, basé sur le plan Sprint 1 du cahier des charges.

## Démarrage

```bash
docker compose up -d postgres
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

- API: http://localhost:3000/api
- Documentation: http://localhost:3000/api/docs
- Santé: http://localhost:3000/api/health

## Vérifications

```bash
npm run typecheck
npm run test
npm run build
```
