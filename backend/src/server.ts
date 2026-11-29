import app from './app';

// Execução local (npm run dev). Na Vercel, a API é servida por api/index.js.
const PORT = process.env.PORT || 3333;

app.listen(PORT, () => {
  console.log(`🚀 Servidor Back-end rodando na porta ${PORT}`);
});
