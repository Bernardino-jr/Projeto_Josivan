import { useEffect, useState } from 'react';
import { Pagina } from '../components/Pagina';
import { EtiquetaStatus } from '../components/EtiquetaStatus';
import { requisicaoAutenticada } from '../services/api';

interface MeuMaterial {
  id_material: number;
  titulo: string;
  descricao: string;
  tipo_material: string;
  status: string;
  data_envio: string;
  motivo_rejeicao: string | null;
  data_rejeicao: string | null;
}

function formatarData(data: string | null) {
  return data ? new Date(data).toLocaleDateString('pt-BR') : '';
}

export function MeusEnvios() {
  const [materiais, setMateriais] = useState<MeuMaterial[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [mensagemErro, setMensagemErro] = useState('');

  useEffect(() => {
    requisicaoAutenticada<MeuMaterial[]>('/materiais/meus')
      .then(setMateriais)
      .catch((erro: Error) => setMensagemErro(erro.message))
      .finally(() => setCarregando(false));
  }, []);

  return (
    <Pagina titulo="Meus envios" subtitulo="Acompanhe a situação dos materiais que você enviou.">
      {mensagemErro && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{mensagemErro}</div>
      )}

      <div className="mt-6">
        {/* Cabeçalho só aparece em telas largas; no celular cada linha vira um cartão. */}
        <div className="hidden md:grid grid-cols-4 gap-4 px-4 py-3 text-xs font-bold text-blue-700 uppercase border-b border-gray-200 bg-gray-50 mb-4">
          <span>Material / Assunto</span>
          <span>Enviado em</span>
          <span>Situação</span>
          <span>Observação</span>
        </div>

        {carregando ? (
          <p className="text-center text-gray-500 py-8">Carregando seus envios...</p>
        ) : materiais.length === 0 ? (
          <p className="text-center text-gray-500 py-8">Você ainda não enviou nenhum material.</p>
        ) : (
          materiais.map((material) => (
            <div
              key={material.id_material}
              className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-2 md:gap-4 px-4 py-4 items-center bg-white border-b border-gray-200 wrap-break-word"
            >
              <div className="flex flex-col col-span-2 md:col-span-1">
                <strong className="text-yellow-500">{material.titulo}</strong>
                <span className="text-sm text-blue-700">{material.descricao}</span>
              </div>
              <p className="text-blue-700">{formatarData(material.data_envio)}</p>
              <div>
                <EtiquetaStatus status={material.status} />
              </div>
              <p className="text-sm text-gray-700 col-span-2 md:col-span-1">
                {material.status === 'REJEITADO' && material.motivo_rejeicao
                  ? `Motivo: ${material.motivo_rejeicao} (${formatarData(material.data_rejeicao)})`
                  : material.status === 'PENDENTE'
                    ? 'Aguardando moderação.'
                    : ''}
              </p>
            </div>
          ))
        )}
      </div>
    </Pagina>
  );
}
