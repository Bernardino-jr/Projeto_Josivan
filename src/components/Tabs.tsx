interface TabsProps {
  abaAtiva: string;
  setAbaAtiva: (aba: string) => void;
}


export function Tabs({ abaAtiva, setAbaAtiva }: TabsProps) {

    return(

        <div className="flex flex-wrap gap-2 mb-8 mt-6">
    
      <button 
        onClick={() => setAbaAtiva('Todos')}
        className={`font-medium rounded-full px-4 py-1.5 text-sm transition-colors whitespace-nowrap ${
          abaAtiva === 'Todos' 
            ? 'bg-[yellow] text-blue-700' 
            : 'text-blue-700 hover:text-[#1E3A8A] hover:bg-yellow-300'
        }`}
      >
        Todos os Materiais
      </button>

      <button 
        onClick={() => setAbaAtiva('PDFs')}
        className={`font-medium rounded-full px-4 py-1.5 text-sm transition-colors whitespace-nowrap ${
          abaAtiva === 'PDFs' 
            ? 'bg-[yellow] text-blue-700' 
            : 'text-blue-700 hover:text-[#1E3A8A] hover:bg-yellow-300'
        }`}
      >
        PDFs
      </button>

      <button 
        onClick={() => setAbaAtiva('Vídeos')}
        className={`font-medium rounded-full px-4 py-1.5 text-sm transition-colors whitespace-nowrap ${
          abaAtiva === 'Vídeos' 
            ? 'bg-[yellow] text-blue-700' 
            : 'text-blue-700 hover:text-[#1E3A8A] hover:bg-yellow-300'
        }`}
      >
        Vídeos
      </button>

      <button 
        onClick={() => setAbaAtiva('Planilhas')}
        className={`font-medium rounded-full px-4 py-1.5 text-sm transition-colors whitespace-nowrap ${
          abaAtiva === 'Planilhas' 
            ? 'bg-[yellow] text-blue-700' 
            : 'text-blue-700 hover:text-[#1E3A8A] hover:bg-yellow-300'
        }`}
      >
        Planilhas/Textos
      </button>

        </div>
    )
}