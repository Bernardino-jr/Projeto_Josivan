const ESTILOS: Record<string, { texto: string; classe: string }> = {
  PENDENTE: { texto: 'Pendente', classe: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  APROVADO: { texto: 'Aprovado', classe: 'bg-green-100 text-green-800 border-green-300' },
  REJEITADO: { texto: 'Rejeitado', classe: 'bg-red-100 text-red-800 border-red-300' },
  ARQUIVADO: { texto: 'Arquivado', classe: 'bg-gray-100 text-gray-700 border-gray-300' },
};

export function EtiquetaStatus({ status }: { status: string }) {
  const estilo = ESTILOS[status] ?? { texto: status, classe: 'bg-gray-100 text-gray-700 border-gray-300' };
  return (
    <span className={`inline-block text-xs font-semibold border rounded-full px-3 py-1 ${estilo.classe}`}>
      {estilo.texto}
    </span>
  );
}
