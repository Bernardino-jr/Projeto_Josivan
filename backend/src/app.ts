import express, { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import cors from 'cors';
import dotenv from 'dotenv';
import { supabase } from './config/supabase';
import authRoutes from './routes/authRoutes';
import materialRoutes from './routes/materialRoutes';
import usuarioRoutes from './routes/usuarioRoutes';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'online',
    projeto: 'Repositório Colaborativo ADS - UNINASSAU',
    bancoConectado: Boolean(supabase),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/materiais', materialRoutes);
app.use('/api/usuarios', usuarioRoutes);

// Erros de upload (arquivo grande ou formato inválido) e outros erros inesperados
// viram JSON em vez da página HTML padrão do Express.
app.use((erro: any, _req: Request, res: Response, _next: NextFunction) => {
  if (erro instanceof multer.MulterError && erro.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ erro: 'Arquivo muito grande. O limite é 4 MB.' });
  }
  if (erro?.message?.startsWith('Formato não permitido')) {
    return res.status(400).json({ erro: erro.message });
  }
  console.error(erro);
  return res.status(500).json({ erro: 'Erro interno no servidor.' });
});

export default app;