// Função da Vercel que atende todas as rotas /api/*.
// O back-end Express (backend/src/app.ts) é empacotado em _backend.cjs
// pelo comando "npm run bundle --prefix backend" durante o build.
import backend from './_backend.cjs';

export default backend.default ?? backend;
