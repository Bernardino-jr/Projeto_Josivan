import { useEffect, useState } from 'react';
import { PAPEIS_MODERACAO, Sessao, obterToken, requisicaoAutenticada, temAlgumPapel } from './api';

// Carrega quem está logado e seus papéis atuais (GET /api/auth/eu).
// Os papéis vêm sempre do banco, então refletem promoções feitas pelo administrador.
export function useSessao() {
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [carregando, setCarregando] = useState(Boolean(obterToken()));

  useEffect(() => {
    if (!obterToken()) return;

    // "ativo" impede atualizar o estado se a tela for fechada antes da resposta chegar.
    let ativo = true;
    requisicaoAutenticada<Sessao>('/auth/eu')
      .then((dados) => { if (ativo) setSessao(dados); })
      .catch(() => { if (ativo) setSessao(null); })
      .finally(() => { if (ativo) setCarregando(false); });

    return () => { ativo = false; };
  }, []);

  return { sessao, carregando };
}

export interface Contadores {
  materiaisPendentes: number;
  pedidosPendentes: number;
}

// Números exibidos ao lado de "Moderação" e "Usuários" no menu.
// Se a busca falhar, o contador apenas fica em 0 (os erros são ignorados de propósito).
export function useContadores(sessao: Sessao | null) {
  const [contadores, setContadores] = useState<Contadores>({ materiaisPendentes: 0, pedidosPendentes: 0 });

  useEffect(() => {
    if (!sessao) return;
    let ativo = true;

    if (temAlgumPapel(sessao, PAPEIS_MODERACAO)) {
      requisicaoAutenticada<unknown[]>('/materiais/pendentes')
        .then((lista) => { if (ativo) setContadores((c) => ({ ...c, materiaisPendentes: lista.length })); })
        .catch(() => {});
    }
    if (temAlgumPapel(sessao, ['ADMINISTRADOR'])) {
      requisicaoAutenticada<{ solicitacoes: unknown[] }>('/usuarios')
        .then((dados) => { if (ativo) setContadores((c) => ({ ...c, pedidosPendentes: dados.solicitacoes.length })); })
        .catch(() => {});
    }

    return () => { ativo = false; };
  }, [sessao]);

  return contadores;
}
