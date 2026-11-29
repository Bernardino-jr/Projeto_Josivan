import { ReactNode } from 'react';
import { Navbar } from './Navbar';
import { Rodape } from './Rodape';
import { useContadores, useSessao } from '../services/useSessao';

interface PaginaProps {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
}

// Moldura comum das telas internas: fundo, menu com os papéis e rodapé.
export function Pagina({ titulo, subtitulo, children }: PaginaProps) {
  const { sessao } = useSessao();
  const contadores = useContadores(sessao);

  return (
    <div className="min-h-screen relative z-0 bg-slate-50">
      <div className="absolute inset-0 opacity-10 bg-[url('/uninassau-bg.jpg')] bg-center bg-contain bg-no-repeat bg-fixed pointer-events-none" />
      <main className="max-w-6xl mx-auto p-6 relative z-10">
        <Navbar sessao={sessao} contadores={contadores} />
        <h1 className="text-2xl font-medium text-blue-700 mt-4">{titulo}</h1>
        {subtitulo && <p className="font-medium text-blue-700 mt-2 mb-4">{subtitulo}</p>}
        {children}
        <Rodape />
      </main>
    </div>
  );
}
