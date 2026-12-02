import { FormEvent, useEffect, useState } from 'react';
import { Pagina } from '../components/Pagina';
import { requisicaoAutenticada } from '../services/api';
import { useSessao } from '../services/useSessao';

const PAPEIS = ['ALUNO', 'PROFESSOR', 'MODERADOR', 'ADMINISTRADOR'];

interface Usuario {
  id_usuario: number;
  matricula: string;
  nome_completo: string;
  email: string;
  papeis: string[];
}

interface Solicitacao {
  id_solicitacao: number;
  data_pedido: string;
  papel: string;
  usuario: { id_usuario: number; nome_completo: string; matricula: string };
}

interface RespostaUsuarios {
  usuarios: Usuario[];
  solicitacoes: Solicitacao[];
}

export function Usuarios() {
  const { sessao } = useSessao();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);
  // Papéis marcados na tela e ainda não salvos, por id de usuário.
  const [edicoes, setEdicoes] = useState<Record<number, string[]>>({});
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [mensagemErro, setMensagemErro] = useState('');
  const [mensagemSucesso, setMensagemSucesso] = useState('');

  async function carregar(termo = busca) {
    setCarregando(true);
    try {
      const filtro = termo.trim() ? `?busca=${encodeURIComponent(termo.trim())}` : '';
      const dados = await requisicaoAutenticada<RespostaUsuarios>(`/usuarios${filtro}`);
      setUsuarios(dados.usuarios);
      setSolicitacoes(dados.solicitacoes);
      setEdicoes({});
    } catch (erro) {
      setMensagemErro((erro as Error).message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function avisar(sucesso: string, erro = '') {
    setMensagemSucesso(sucesso);
    setMensagemErro(erro);
  }

  async function decidirSolicitacao(solicitacao: Solicitacao, decisao: 'APROVADA' | 'RECUSADA') {
    avisar('');
    try {
      await requisicaoAutenticada(`/usuarios/solicitacoes/${solicitacao.id_solicitacao}`, {
        method: 'PATCH',
        body: JSON.stringify({ decisao }),
      });
      avisar(
        `Pedido de ${solicitacao.usuario.nome_completo} (${solicitacao.papel}) ${decisao === 'APROVADA' ? 'aprovado' : 'recusado'}.`
      );
      await carregar();
    } catch (erro) {
      avisar('', (erro as Error).message);
    }
  }

  function papeisEmEdicao(usuario: Usuario) {
    return edicoes[usuario.id_usuario] ?? usuario.papeis;
  }

  function alternarPapel(usuario: Usuario, papel: string) {
    const atuais = papeisEmEdicao(usuario);
    const novos = atuais.includes(papel) ? atuais.filter((p) => p !== papel) : [...atuais, papel];
    setEdicoes((e) => ({ ...e, [usuario.id_usuario]: novos }));
  }

  async function salvarPapeis(usuario: Usuario) {
    avisar('');
    try {
      await requisicaoAutenticada(`/usuarios/${usuario.id_usuario}/papeis`, {
        method: 'PUT',
        body: JSON.stringify({ papeis: papeisEmEdicao(usuario) }),
      });
      avisar(`Papéis de ${usuario.nome_completo} atualizados.`);
      await carregar();
    } catch (erro) {
      avisar('', (erro as Error).message);
    }
  }

  function pesquisar(evento: FormEvent) {
    evento.preventDefault();
    carregar(busca);
  }

  return (
    <Pagina titulo="Usuários" subtitulo="Aprove pedidos de perfil e gerencie os papéis de cada pessoa.">
      {mensagemErro && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{mensagemErro}</div>
      )}
      {mensagemSucesso && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{mensagemSucesso}</div>
      )}

      {/* Pedidos pendentes */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
        <h2 className="text-lg font-bold text-blue-700 mb-3">Pedidos pendentes ({solicitacoes.length})</h2>
        {solicitacoes.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhum pedido aguardando decisão.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-200">
            {solicitacoes.map((solicitacao) => (
              <li key={solicitacao.id_solicitacao} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="text-sm text-gray-800">
                  <strong>{solicitacao.usuario.nome_completo}</strong> ({solicitacao.usuario.matricula}) pediu{' '}
                  <strong className="text-blue-700">{solicitacao.papel}</strong>
                  <span className="text-xs text-gray-500">
                    {' '}· {new Date(solicitacao.data_pedido).toLocaleDateString('pt-BR')}
                  </span>
                </span>
                <span className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => decidirSolicitacao(solicitacao, 'APROVADA')}
                    className="bg-green-600 hover:bg-green-700 text-white rounded px-3 py-1 text-sm font-semibold cursor-pointer"
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    onClick={() => decidirSolicitacao(solicitacao, 'RECUSADA')}
                    className="bg-red-600 hover:bg-red-700 text-white rounded px-3 py-1 text-sm font-semibold cursor-pointer"
                  >
                    Recusar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Busca */}
      <form onSubmit={pesquisar} className="flex gap-3 mb-4">
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome ou matrícula..."
          className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
        />
        <button type="submit" className="bg-yellow-500 hover:bg-yellow-600 text-white font-semibold px-6 rounded-lg cursor-pointer">
          Buscar
        </button>
      </form>

      {/* Todos os usuários (cabeçalho só em telas largas; no celular cada linha vira um cartão) */}
      <div className="hidden md:grid grid-cols-6 gap-4 px-4 py-3 text-xs font-bold text-blue-700 uppercase border-b border-gray-200 bg-gray-50">
        <span className="col-span-2">Usuário</span>
        <span className="col-span-3">Papéis</span>
        <span></span>
      </div>

      {carregando ? (
        <p className="text-center text-gray-500 py-8">Carregando usuários...</p>
      ) : usuarios.length === 0 ? (
        <p className="text-center text-gray-500 py-8">Nenhum usuário encontrado.</p>
      ) : (
        usuarios.map((usuario) => {
          const papeis = papeisEmEdicao(usuario);
          const alterado = usuario.id_usuario in edicoes;
          const souEu = usuario.id_usuario === sessao?.usuario.id_usuario;
          return (
            <div key={usuario.id_usuario} className="grid grid-cols-2 md:grid-cols-6 gap-x-4 gap-y-2 md:gap-4 px-4 py-3 items-center bg-white border-b border-gray-200 wrap-break-word">
              <div className="col-span-2 flex flex-col">
                <strong className="text-gray-800">{usuario.nome_completo}{souEu ? ' (você)' : ''}</strong>
                <span className="text-xs text-gray-500">{usuario.matricula} · {usuario.email}</span>
              </div>
              <div className="col-span-2 md:col-span-3 flex flex-wrap gap-3">
                {PAPEIS.map((papel) => {
                  const travado = souEu && papel === 'ADMINISTRADOR';
                  return (
                    <label
                      key={papel}
                      className={`flex items-center gap-1 text-xs font-semibold ${travado ? 'text-gray-400' : 'text-gray-700'}`}
                      title={travado ? 'Você não pode remover o seu próprio papel de administrador.' : undefined}
                    >
                      <input
                        type="checkbox"
                        checked={papeis.includes(papel)}
                        disabled={travado}
                        onChange={() => alternarPapel(usuario, papel)}
                      />
                      {papel}
                    </label>
                  );
                })}
              </div>
              <div>
                <button
                  type="button"
                  disabled={!alterado}
                  onClick={() => salvarPapeis(usuario)}
                  className="bg-blue-700 hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded px-4 py-1.5 text-sm font-semibold cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </div>
          );
        })
      )}
    </Pagina>
  );
}
