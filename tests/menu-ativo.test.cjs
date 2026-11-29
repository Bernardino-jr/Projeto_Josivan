const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { transformSync } = require('../backend/node_modules/esbuild');

// Monta a Navbar real com uma sessão de administrador, estando na rota informada.
function montarNavbar(rotaAtual) {
  const storage = new Map([['@uninassau_ads:token', 'token-teste']]);
  function carregar(arquivo, dependencias) {
    const modulo = { exports: {} };
    const codigo = transformSync(readFileSync(arquivo, 'utf8'), {
      loader: 'tsx', format: 'cjs',
      define: { 'import.meta.env.VITE_API_URL': 'undefined' },
      banner: arquivo.endsWith('.tsx') ? "const React = require('react');" : '',
    }).code;
    vm.runInNewContext(codigo, {
      module: modulo, exports: modulo.exports,
      localStorage: { getItem: (c) => storage.get(c) ?? null, removeItem: (c) => storage.delete(c) },
      require: (nome) => dependencias[nome],
    });
    return modulo.exports;
  }
  const api = carregar('src/services/api.ts', {});
  const { Navbar } = carregar('src/components/Navbar.tsx', {
    '../services/api': api,
    'react-router-dom': { useNavigate: () => () => {}, useLocation: () => ({ pathname: rotaAtual }) },
    react: { createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }) },
  });
  const sessao = {
    usuario: { id_usuario: 1, matricula: '1', nome: 'Admin' },
    papeis: ['ALUNO', 'ADMINISTRADOR'],
    solicitacoesPendentes: [],
  };
  const elementos = (no) => (no && typeof no === 'object' ? [no, ...no.children.flatMap(elementos)] : []);
  const texto = (no) => (no && typeof no === 'object' ? no.children.map(texto).join('') : String(no ?? ''));
  const botoes = elementos(Navbar({ sessao })).filter((no) => no.type === 'button');
  return {
    ativos: botoes.filter((b) => b.props['aria-current'] === 'page').map(texto),
    classe: (rotulo) => botoes.find((b) => texto(b).startsWith(rotulo)).props.className,
  };
}

test('o link da página atual fica marcado como ativo', () => {
  assert.deepEqual(montarNavbar('/moderacao').ativos, ['Moderação']);
  assert.deepEqual(montarNavbar('/usuarios').ativos, ['Usuários']);
  assert.deepEqual(montarNavbar('/meus-envios').ativos, ['Meus envios']);
});

test('no repositório, o ativo é "Início"', () => {
  assert.deepEqual(montarNavbar('/repositorio').ativos, ['Início']);
});

test('o link ativo tem visual diferente dos demais', () => {
  const tela = montarNavbar('/moderacao');
  assert.notEqual(tela.classe('Moderação'), tela.classe('Usuários'));
});
