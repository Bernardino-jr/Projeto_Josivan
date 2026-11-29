import { useLocation, useNavigate } from 'react-router-dom';
import { PAPEIS_MODERACAO, Sessao, encerrarSessao, obterToken, temAlgumPapel } from '../services/api';

interface NavbarProps {
  sessao?: Sessao | null;
  contadores?: { materiaisPendentes: number; pedidosPendentes: number };
}

interface LinkMenu {
  rotulo: string;
  caminho: string;
  contador?: number;
}

export function Navbar({ sessao = null, contadores }: NavbarProps = {}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  function lidarComSaida() {
    encerrarSessao();
    navigate('/', { replace: true });
  }

  // Cada pessoa vê só os links que pode usar.
  // "Início" aparece sempre: logado vai para o repositório, deslogado para o login.
  const links: LinkMenu[] = [
    { rotulo: 'Início', caminho: obterToken() ? '/repositorio' : '/' },
  ];
  if (sessao) {
    links.push({ rotulo: 'Meus envios', caminho: '/meus-envios' });
    if (temAlgumPapel(sessao, PAPEIS_MODERACAO)) {
      links.push({ rotulo: 'Moderação', caminho: '/moderacao', contador: contadores?.materiaisPendentes });
    }
    if (temAlgumPapel(sessao, ['ADMINISTRADOR'])) {
      links.push({ rotulo: 'Usuários', caminho: '/usuarios', contador: contadores?.pedidosPendentes });
    }
  }

  return (
    <nav className="bg-white border-b border-gray-200 py-4 px-6 flex flex-nowrap gap-4 justify-between items-center shadow-sm relative z-10">
      
      {/* Esquerda: Logo + Título + menu conforme os papéis */}
      <div className="flex flex-nowrap items-center gap-4">
        <img src="/aba.png" alt="Logo UNINASSAU" className="h-20 w-20 object-contain" />
        <h1 className="text-xl font-bold text-yellow-500 whitespace-nowrap">
          Repositório Acadêmico
        </h1>
        {links.map((link) => {
          // Destaca o link da página em que a pessoa está.
          const ativo = pathname === link.caminho;
          return (
          <button
            key={link.caminho}
            type="button"
            onClick={() => navigate(link.caminho)}
            aria-current={ativo ? 'page' : undefined}
            className={`font-medium rounded-full px-4 py-1.5 text-sm transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
              ativo
                ? 'bg-[yellow] text-blue-700'
                : 'text-blue-700 hover:text-[#1E3A8A] hover:bg-yellow-300'
            }`}
          >
            {link.rotulo}
            {link.contador ? (
              <span className="bg-red-600 text-white text-xs rounded-full px-2 py-0.5">{link.contador}</span>
            ) : null}
          </button>
          );
        })}
      </div>

      {/* Direita: Link Oficial do Portal */}
      <div className="flex flex-nowrap items-center gap-2">
        <a 
          href="https://aluno.sereduc.com/" 
          target="_blank" 
          rel="noopener noreferrer"
          className="bg-yellow-500 hover:bg-blue-700 text-white font-semibold py-1.5 px-3 rounded-md transition-colors shadow-sm inline-block text-xs whitespace-nowrap"
        >
          Acessar Portal do Aluno
        </a>
        {obterToken() && (
          <button
            type="button"
            onClick={lidarComSaida}
            className="bg-red-600 hover:bg-red-700 text-white font-semibold py-1.5 px-3 rounded-md transition-colors shadow-sm inline-block text-xs cursor-pointer"
          >
            Sair
          </button>
        )}
      </div>

    </nav>
  );
}
