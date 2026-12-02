import { FormEvent, useEffect, useState } from 'react';
import { Pagina } from '../components/Pagina';
import { requisicaoAutenticada } from '../services/api';
import { useSessao } from '../services/useSessao';

interface MaterialPendente {
  id_material: number;
  titulo: string;
  descricao: string;
  tipo_material: string;
  data_envio: string;
  id_usuario_autor: number;
  url_download: string | null;
  autor?: { nome_completo: string; matricula: string } | null;
  turma?: { semestre?: number; disciplina?: { nome?: string } } | null;
}

export function Moderacao() {
  const { sessao } = useSessao();
  const [materiais, setMateriais] = useState<MaterialPendente[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [mensagemErro, setMensagemErro] = useState('');
  const [mensagemSucesso, setMensagemSucesso] = useState('');
  const [processando, setProcessando] = useState<number | null>(null);

  // Janela de rejeição
  const [emRejeicao, setEmRejeicao] = useState<MaterialPendente | null>(null);
  const [motivo, setMotivo] = useState('');

  useEffect(() => {
    requisicaoAutenticada<MaterialPendente[]>('/materiais/pendentes')
      .then(setMateriais)
      .catch((erro: Error) => setMensagemErro(erro.message))
      .finally(() => setCarregando(false));
  }, []);

  async function decidir(material: MaterialPendente, status: 'APROVADO' | 'REJEITADO', motivoRejeicao?: string) {
    setMensagemErro('');
    setMensagemSucesso('');
    setProcessando(material.id_material);
    try {
      await requisicaoAutenticada(`/materiais/${material.id_material}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, motivo: motivoRejeicao }),
      });
      setMateriais((lista) => lista.filter((item) => item.id_material !== material.id_material));
      setMensagemSucesso(`"${material.titulo}" foi ${status === 'APROVADO' ? 'aprovado' : 'rejeitado'}.`);
      setEmRejeicao(null);
      setMotivo('');
    } catch (erro) {
      setMensagemErro((erro as Error).message);
    } finally {
      setProcessando(null);
    }
  }

  function confirmarRejeicao(evento: FormEvent) {
    evento.preventDefault();
    if (emRejeicao && motivo.trim()) {
      decidir(emRejeicao, 'REJEITADO', motivo.trim());
    }
  }

  return (
    <Pagina titulo="Moderação" subtitulo="Materiais enviados pelos alunos aguardando aprovação.">
      {mensagemErro && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{mensagemErro}</div>
      )}
      {mensagemSucesso && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{mensagemSucesso}</div>
      )}

      <div className="mt-6">
        {/* Cabeçalho só aparece em telas largas; no celular cada linha vira um cartão. */}
        <div className="hidden md:grid grid-cols-6 gap-4 px-4 py-3 text-xs font-bold text-blue-700 uppercase border-b border-gray-200 bg-gray-50 mb-4">
          <span className="col-span-2">Material / Assunto</span>
          <span>Disciplina</span>
          <span>Autor</span>
          <span>Formato</span>
          <span>Ações</span>
        </div>

        {carregando ? (
          <p className="text-center text-gray-500 py-8">Carregando materiais pendentes...</p>
        ) : materiais.length === 0 ? (
          <p className="text-center text-gray-500 py-8">Nenhum material aguardando moderação. 🎉</p>
        ) : (
          materiais.map((material) => {
            const ehMeu = material.id_usuario_autor === sessao?.usuario.id_usuario;
            const ocupado = processando === material.id_material;
            return (
              <div
                key={material.id_material}
                className="grid grid-cols-2 md:grid-cols-6 gap-x-4 gap-y-2 md:gap-4 px-4 py-4 items-center bg-white border-b border-gray-200 wrap-break-word"
              >
                <div className="flex flex-col col-span-2">
                  <strong className="text-yellow-500">{material.titulo}</strong>
                  <span className="text-sm text-blue-700">{material.descricao}</span>
                  <span className="text-xs text-gray-500">
                    Enviado em {new Date(material.data_envio).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <p className="text-blue-700">
                  {material.turma?.disciplina?.nome || 'ADS Geral'}
                  {material.turma?.semestre ? ` · ${material.turma.semestre}º período` : ''}
                </p>
                <p className="text-sm text-gray-700">
                  {material.autor?.nome_completo || '—'}
                  <br />
                  <span className="text-xs text-gray-500">{material.autor?.matricula}</span>
                </p>
                <p className="text-blue-700">{material.tipo_material}</p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      material.url_download
                        ? window.open(material.url_download, '_blank', 'noopener,noreferrer')
                        : alert('Este material não possui arquivo anexado.')
                    }
                    className="border border-gray-300 rounded px-3 py-1 text-sm font-semibold text-gray-700 hover:bg-yellow-500 transition-colors cursor-pointer"
                  >
                    Abrir ↗
                  </button>
                  <button
                    type="button"
                    disabled={ehMeu || ocupado}
                    title={ehMeu ? 'Você não pode moderar o seu próprio material.' : undefined}
                    onClick={() => decidir(material, 'APROVADO')}
                    className="bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded px-3 py-1 text-sm font-semibold cursor-pointer"
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    disabled={ehMeu || ocupado}
                    title={ehMeu ? 'Você não pode moderar o seu próprio material.' : undefined}
                    onClick={() => { setEmRejeicao(material); setMotivo(''); }}
                    className="bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded px-3 py-1 text-sm font-semibold cursor-pointer"
                  >
                    Rejeitar
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {emRejeicao && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={confirmarRejeicao} className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md flex flex-col gap-4">
            <h2 className="text-lg font-bold text-blue-700">Rejeitar "{emRejeicao.titulo}"</h2>
            <label className="text-sm font-semibold text-gray-700" htmlFor="motivo-rejeicao">
              Motivo (o aluno verá esta mensagem)
            </label>
            <textarea
              id="motivo-rejeicao"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={500}
              rows={4}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEmRejeicao(null)}
                className="border border-gray-300 rounded px-4 py-2 text-sm font-semibold text-gray-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!motivo.trim() || processando !== null}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white rounded px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Confirmar rejeição
              </button>
            </div>
          </form>
        </div>
      )}
    </Pagina>
  );
}
