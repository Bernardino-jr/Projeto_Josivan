const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { transformSync } = require('../backend/node_modules/esbuild');

// Carrega um arquivo TypeScript do back-end, trocando os imports por dublês.
function carregar(arquivo, dependencias = {}) {
  const modulo = { exports: {} };
  const codigo = transformSync(readFileSync(arquivo, 'utf8'), { loader: 'ts', format: 'cjs' }).code;
  vm.runInNewContext(codigo, {
    module: modulo,
    exports: modulo.exports,
    process: { env: {} },
    require(nome) {
      if (nome in dependencias) return dependencias[nome];
      throw new Error(`Dependência inesperada: ${nome}`);
    },
  });
  return modulo.exports;
}

const regras = carregar('backend/src/services/regrasPapeis.ts');

// ---------------------------------------------------------------- cadastro
test('cargo professor pede PROFESSOR e representante pede MODERADOR', () => {
  assert.equal(regras.papelSolicitadoPorCargo('professor'), 'PROFESSOR');
  assert.equal(regras.papelSolicitadoPorCargo('representante'), 'MODERADOR');
});

test('cargo aluno, dev ou vazio não gera pedido', () => {
  assert.equal(regras.papelSolicitadoPorCargo('aluno'), null);
  assert.equal(regras.papelSolicitadoPorCargo('dev'), null);
  assert.equal(regras.papelSolicitadoPorCargo(undefined), null);
});

// ---------------------------------------------------------------- moderação
const pendenteDeOutro = { status: 'PENDENTE', id_usuario_autor: 7 };

test('aprovar material pendente de outra pessoa é permitido', () => {
  assert.equal(
    regras.validarModeracao({ material: pendenteDeOutro, idModerador: 1, status: 'APROVADO' }),
    null,
  );
});

test('status diferente de APROVADO/REJEITADO dá 400', () => {
  const erro = regras.validarModeracao({ material: pendenteDeOutro, idModerador: 1, status: 'ARQUIVADO' });
  assert.equal(erro.status, 400);
});

test('rejeitar sem motivo dá 400', () => {
  const erro = regras.validarModeracao({ material: pendenteDeOutro, idModerador: 1, status: 'REJEITADO', motivo: '   ' });
  assert.equal(erro.status, 400);
  assert.match(erro.erro, /motivo/i);
});

test('material inexistente dá 404', () => {
  const erro = regras.validarModeracao({ material: null, idModerador: 1, status: 'APROVADO' });
  assert.equal(erro.status, 404);
});

test('autor não pode moderar o próprio material (409)', () => {
  const erro = regras.validarModeracao({ material: pendenteDeOutro, idModerador: 7, status: 'APROVADO' });
  assert.equal(erro.status, 409);
});

test('material que não está pendente dá 409', () => {
  const erro = regras.validarModeracao({
    material: { status: 'APROVADO', id_usuario_autor: 7 }, idModerador: 1, status: 'REJEITADO', motivo: 'x',
  });
  assert.equal(erro.status, 409);
});

// ---------------------------------------------------------------- papéis
test('lista de papéis vazia ou com papel desconhecido dá 400', () => {
  assert.equal(regras.validarNovosPapeis({ papeis: [], idAlvo: 2, idAdmin: 1 }).status, 400);
  assert.equal(regras.validarNovosPapeis({ papeis: ['DEV'], idAlvo: 2, idAdmin: 1 }).status, 400);
});

test('admin não pode tirar o próprio ADMINISTRADOR (409)', () => {
  const erro = regras.validarNovosPapeis({ papeis: ['ALUNO'], idAlvo: 1, idAdmin: 1 });
  assert.equal(erro.status, 409);
});

test('admin pode mudar papéis de outra pessoa', () => {
  assert.equal(regras.validarNovosPapeis({ papeis: ['ALUNO', 'PROFESSOR'], idAlvo: 2, idAdmin: 1 }), null);
});

// ---------------------------------------------------------------- middleware
function carregarMiddleware() {
  return carregar('backend/src/middlewares/authMiddleware.ts', {
    express: {},
    jsonwebtoken: { verify() {}, default: { verify() {} } },
    '../services/papeis': { buscarPapeis: async () => [] },
    '../services/regrasPapeis': regras,
  });
}

function respostaFalsa() {
  const resposta = { codigo: null, corpo: null };
  resposta.status = (codigo) => { resposta.codigo = codigo; return resposta; };
  resposta.json = (corpo) => { resposta.corpo = corpo; return resposta; };
  return resposta;
}

async function executar(middleware) {
  const req = { usuario: { id_usuario: 5 } };
  const res = respostaFalsa();
  let avancou = false;
  await middleware(req, res, () => { avancou = true; });
  return { req, res, avancou };
}

test('aluno é barrado com 403 numa rota de moderação', async () => {
  const { criarExigirPapel } = carregarMiddleware();
  const exigir = criarExigirPapel(async () => ['ALUNO']);
  const { res, avancou } = await executar(exigir('PROFESSOR', 'MODERADOR', 'ADMINISTRADOR'));
  assert.equal(avancou, false);
  assert.equal(res.codigo, 403);
});

test('professor passa e os papéis ficam disponíveis na requisição', async () => {
  const { criarExigirPapel } = carregarMiddleware();
  const exigir = criarExigirPapel(async () => ['ALUNO', 'PROFESSOR']);
  const { req, avancou } = await executar(exigir('PROFESSOR', 'MODERADOR', 'ADMINISTRADOR'));
  assert.equal(avancou, true);
  assert.deepEqual([...req.papeis], ['ALUNO', 'PROFESSOR']);
});

test('quem perde o papel é barrado já no pedido seguinte', async () => {
  const { criarExigirPapel } = carregarMiddleware();
  let papeisNoBanco = ['MODERADOR'];
  const middleware = criarExigirPapel(async () => papeisNoBanco)('MODERADOR');
  assert.equal((await executar(middleware)).avancou, true);
  papeisNoBanco = ['ALUNO'];
  const segunda = await executar(middleware);
  assert.equal(segunda.avancou, false);
  assert.equal(segunda.res.codigo, 403);
});

test('falha ao consultar o banco responde 503 sem liberar', async () => {
  const { criarExigirPapel } = carregarMiddleware();
  const exigir = criarExigirPapel(async () => { throw new Error('fora do ar'); });
  const { res, avancou } = await executar(exigir('ADMINISTRADOR'));
  assert.equal(avancou, false);
  assert.equal(res.codigo, 503);
});
