import { ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './Pages/Login';
import { Repositorio } from './Pages/Repositorio';
import { MeusEnvios } from './Pages/MeusEnvios';
import { Moderacao } from './Pages/Moderacao';
import { Usuarios } from './Pages/Usuarios';
import { PAPEIS_MODERACAO, obterToken, temAlgumPapel } from './services/api';
import { useSessao } from './services/useSessao';

interface RotaPrivadaProps {
  children: ReactNode;
}

// Só confere se existe um token salvo. Se ele estiver vencido, a primeira
// chamada à API recebe 401 e requisicaoAutenticada leva a pessoa ao login.
function RotaPrivada({ children }: RotaPrivadaProps) {
  const estaAutenticado = Boolean(obterToken());
  return estaAutenticado ? <>{children}</> : <Navigate to="/" replace />;
}

interface RotaComPapelProps extends RotaPrivadaProps {
  papeis: string[];
}

// Esconde a tela de quem não tem o papel. A proteção real está no back-end.
function RotaComPapel({ children, papeis }: RotaComPapelProps) {
  const { sessao, carregando } = useSessao();

  if (!obterToken()) return <Navigate to="/" replace />;
  if (carregando) return <p className="text-center text-gray-500 py-8">Carregando...</p>;
  if (!temAlgumPapel(sessao, papeis)) return <Navigate to="/repositorio" replace />;
  return <>{children}</>;
}

export function Rotas() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />

        {/* Rotas protegidas: exigem login */}
        <Route
          path="/repositorio"
          element={
            <RotaPrivada>
              <Repositorio />
            </RotaPrivada>
          }
        />
        <Route
          path="/meus-envios"
          element={
            <RotaPrivada>
              <MeusEnvios />
            </RotaPrivada>
          }
        />

        {/* Rotas por papel */}
        <Route
          path="/moderacao"
          element={
            <RotaComPapel papeis={PAPEIS_MODERACAO}>
              <Moderacao />
            </RotaComPapel>
          }
        />
        <Route
          path="/usuarios"
          element={
            <RotaComPapel papeis={['ADMINISTRADOR']}>
              <Usuarios />
            </RotaComPapel>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
