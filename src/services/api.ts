// Sem VITE_API_URL, usa o mesmo domínio: na Vercel o /api é a própria função,
// e em desenvolvimento o Vite repassa /api ao back-end local (vite.config.js).
const URL_BASE_API = import.meta.env.VITE_API_URL || '/api';
const CHAVE_TOKEN_STORAGE = '@uninassau_ads:token';
const CHAVE_USUARIO_STORAGE = '@uninassau_ads:usuario';

export interface UsuarioLogado {
  id_usuario: number;
  matricula: string;
  nome: string;
}

export function salvarSessao(token: string, usuario: UsuarioLogado): void {
  localStorage.setItem(CHAVE_TOKEN_STORAGE, token);
  localStorage.setItem(CHAVE_USUARIO_STORAGE, JSON.stringify(usuario));
}

export function obterToken(): string | null {
  return localStorage.getItem(CHAVE_TOKEN_STORAGE);
}

export function encerrarSessao(): void {
  localStorage.removeItem(CHAVE_TOKEN_STORAGE);
  localStorage.removeItem(CHAVE_USUARIO_STORAGE);
}

// Deve ser igual a PAPEIS_MODERACAO em backend/src/services/regrasPapeis.ts.
export const PAPEIS_MODERACAO = ['PROFESSOR', 'MODERADOR', 'ADMINISTRADOR'];

export interface Sessao {
  usuario: UsuarioLogado;
  papeis: string[];
  solicitacoesPendentes: string[];
}

export function temAlgumPapel(sessao: Sessao | null, exigidos: string[]): boolean {
  return Boolean(sessao?.papeis.some((papel) => exigidos.includes(papel)));
}

// Chama a API com o token da sessão. Devolve o JSON da resposta ou lança
// um Error com a mensagem pronta para mostrar na tela.
export async function requisicaoAutenticada<T = any>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${URL_BASE_API}${caminho}`, {
      ...opcoes,
      headers: {
        'Content-Type': 'application/json',
        ...(opcoes.headers || {}),
        Authorization: `Bearer ${obterToken() ?? ''}`,
      },
    });
  } catch {
    throw new Error('Erro de conexão com o servidor. Verifique se o Back-end está ativo.');
  }

  if (resposta.status === 401) {
    encerrarSessao();
    window.location.assign('/');
    throw new Error('Sua sessão expirou. Entre novamente.');
  }

  let dados: any;
  try {
    dados = await resposta.json();
  } catch {
    throw new Error(`O servidor retornou uma resposta inválida (HTTP ${resposta.status}).`);
  }

  if (resposta.status === 403) {
    throw new Error('Você não tem permissão para isso.');
  }
  if (!resposta.ok) {
    throw new Error(dados?.erro || `Erro ${resposta.status} ao falar com o servidor.`);
  }
  return dados as T;
}

export { URL_BASE_API };