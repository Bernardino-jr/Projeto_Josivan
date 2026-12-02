// Regras de papéis e moderação. Funções puras: não acessam o banco,
// por isso podem ser testadas isoladamente (tests/regras-papeis.test.cjs).

export const PAPEIS = ['ALUNO', 'PROFESSOR', 'MODERADOR', 'ADMINISTRADOR'] as const;
export type NomePapel = (typeof PAPEIS)[number];

export const PAPEIS_MODERACAO: NomePapel[] = ['PROFESSOR', 'MODERADOR', 'ADMINISTRADOR'];

const STATUS_DECISAO_MODERACAO = ['APROVADO', 'REJEITADO'];

// As validações devolvem o erro a responder (status HTTP + mensagem)
// ou null quando a ação é permitida.
export interface ErroRegra {
  status: number;
  erro: string;
}

// Cargo escolhido no cadastro -> papel que a pessoa está pedindo.
export function papelSolicitadoPorCargo(cargo?: string): NomePapel | null {
  if (cargo === 'professor') return 'PROFESSOR';
  if (cargo === 'representante') return 'MODERADOR';
  return null;
}

export function temAlgumPapel(papeisUsuario: string[], exigidos: string[]): boolean {
  return papeisUsuario.some((papel) => exigidos.includes(papel));
}

interface DadosModeracao {
  material: { status: string; id_usuario_autor: number } | null;
  idModerador?: number;
  status: string;
  motivo?: string;
}

export function validarModeracao({ material, idModerador, status, motivo }: DadosModeracao): ErroRegra | null {
  if (!STATUS_DECISAO_MODERACAO.includes(status)) {
    return { status: 400, erro: 'Status inválido. Use APROVADO ou REJEITADO.' };
  }
  if (status === 'REJEITADO' && !String(motivo ?? '').trim()) {
    return { status: 400, erro: 'O motivo é obrigatório ao rejeitar um material.' };
  }
  if (!material) {
    return { status: 404, erro: 'Material não encontrado.' };
  }
  if (material.id_usuario_autor === idModerador) {
    return { status: 409, erro: 'Você não pode moderar um material enviado por você.' };
  }
  if (material.status !== 'PENDENTE') {
    return { status: 409, erro: 'Este material já foi moderado.' };
  }
  return null;
}

interface DadosNovosPapeis {
  papeis: unknown;
  idAlvo: number;
  idAdmin?: number;
}

export function validarNovosPapeis({ papeis, idAlvo, idAdmin }: DadosNovosPapeis): ErroRegra | null {
  if (!Array.isArray(papeis) || papeis.length === 0) {
    return { status: 400, erro: 'Informe pelo menos um papel.' };
  }
  if (papeis.some((papel) => !PAPEIS.includes(papel))) {
    return { status: 400, erro: 'Papel desconhecido.' };
  }
  if (idAlvo === idAdmin && !papeis.includes('ADMINISTRADOR')) {
    return { status: 409, erro: 'Você não pode remover o seu próprio papel de administrador.' };
  }
  return null;
}
