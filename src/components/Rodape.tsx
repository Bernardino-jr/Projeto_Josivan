export function Rodape() {
  const anoAtual = new Date().getFullYear();

  return (
    <footer className="mt-16 pb-8 pt-6 text-center border-t border-gray-200">
      <p className="text-sm text-gray-800">
        Desenvolvido de forma colaborativa e sem fins lucrativos pela turma de{' '}
        <strong className="text-blue-700 font-semibold">
          Análise e Desenvolvimento de Sistemas
        </strong>
        .
      </p>
      <p className="text-xs text-gray-600 mt-2">
        Projeto de Código Aberto © {anoAtual} | UNINASSAU
      </p>
    </footer>
  );
}
