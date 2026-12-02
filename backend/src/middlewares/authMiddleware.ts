import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { buscarPapeis } from '../services/papeis';
import { temAlgumPapel } from '../services/regrasPapeis';

// O valor fixo é só para desenvolvimento; em produção defina JWT_SECRET.
// Precisa ser a mesma chave usada para assinar o token em authRoutes.ts.
const CHAVE_SECRETA_JWT = process.env.JWT_SECRET || 'uninassau_ads_repositorio_chave_secreta_2026';
const PREFIXO_BEARER = 'Bearer ';

export interface DadosUsuarioToken {
  id_usuario: number;
  matricula: string;
  nome: string;
}

export interface RequisicaoAutenticada extends Request {
  usuario?: DadosUsuarioToken;
}

function extrairTokenDoCabecalho(cabecalhoAutorizacao?: string): string | null {
  if (!cabecalhoAutorizacao || !cabecalhoAutorizacao.startsWith(PREFIXO_BEARER)) {
    return null;
  }
  return cabecalhoAutorizacao.slice(PREFIXO_BEARER.length).trim();
}

// Valida o token "Bearer" e guarda em req.usuario os dados de quem está logado.
export function verificarToken(req: RequisicaoAutenticada, res: Response, next: NextFunction) {
  const token = extrairTokenDoCabecalho(req.headers.authorization);

  if (!token) {
    return res.status(401).json({ erro: 'Acesso negado. Token de autenticação ausente.' });
  }

  try {
    req.usuario = jwt.verify(token, CHAVE_SECRETA_JWT) as DadosUsuarioToken;
    return next();
  } catch {
    return res.status(401).json({ erro: 'Sessão expirada ou token inválido.' });
  }
}
export interface RequisicaoComPapeis extends RequisicaoAutenticada {
  papeis?: string[];
}

type BuscarPapeis = (idUsuario: number) => Promise<string[]>;

// Cria o "porteiro" de permissão. Os papéis são lidos do banco a cada pedido,
// então uma promoção ou remoção de papel vale imediatamente.
// Usar sempre DEPOIS de verificarToken.
export function criarExigirPapel(buscar: BuscarPapeis) {
  return (...exigidos: string[]) =>
    async (req: RequisicaoComPapeis, res: Response, next: NextFunction) => {
      const idUsuario = req.usuario?.id_usuario;
      if (!idUsuario) {
        return res.status(401).json({ erro: 'Acesso negado. Token de autenticação ausente.' });
      }

      let papeis: string[];
      try {
        papeis = await buscar(idUsuario);
      } catch {
        return res.status(503).json({ erro: 'Não foi possível verificar suas permissões agora.' });
      }

      if (!temAlgumPapel(papeis, exigidos)) {
        return res.status(403).json({ erro: 'Você não tem permissão para esta ação.' });
      }

      req.papeis = papeis;
      return next();
    };
}

export const exigirPapel = criarExigirPapel(buscarPapeis);
