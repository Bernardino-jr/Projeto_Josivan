interface Material {
  id: number;
  titulo: string;
  assunto: string;
  disciplina: string;
  periodo: string;
  formato: string;
  urlDownload?: string | null;
}

export function LinhaMaterial(props: Material) {
  function handleAbrir() {
    if (!props.urlDownload) {
      alert('Este material de exemplo não possui arquivo anexado no Storage.');
      return;
    }

    window.open(props.urlDownload, '_blank', 'noopener,noreferrer');
  }

  // No celular a linha vira um cartão de 2 colunas (título na largura toda);
  // a partir de md (768px) volta a ser a linha de 5 colunas da tabela.
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-x-4 gap-y-2 md:gap-4 px-4 py-4 items-center bg-white border-b border-gray-200 hover:bg-gray-50 wrap-break-word">
      <div className="flex flex-col col-span-2 md:col-span-1">
        <strong className="text-yellow-500">{props.titulo}</strong>
        <span className="text-sm text-blue-700">{props.assunto}</span>
      </div>

      <p className="text-blue-700">{props.disciplina}</p>

      <p className="text-yellow-500">{props.periodo}</p>

      <p className="text-blue-700">{props.formato}</p>

      <div>
        <button
          type="button"
          onClick={handleAbrir}
          className="border border-gray-300 rounded px-4 py-1.5 text-sm font-semibold text-gray-700 hover:bg-yellow-500 transition-colors cursor-pointer"
        >
          Abrir ↗
        </button>
      </div>
    </div>
  );
}