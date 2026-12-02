import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabase';
import { DadosUsuarioToken, RequisicaoAutenticada, verificarToken } from '../middlewares/authMiddleware';
import { atribuirPapel, buscarIdPapel, buscarPapeis } from '../services/papeis';
import { papelSolicitadoPorCargo } from '../services/regrasPapeis';

const router = Router();

const CHAVE_SECRETA_JWT = process.env.JWT_SECRET || 'uninassau_ads_repositorio_chave_secreta_2026';
const TEMPO_EXPIRACAO_TOKEN = '8h';
const CUSTO_HASH_BCRYPT = 10;
const CODIGO_ERRO_DUPLICIDADE_POSTGRES = '23505';

function gerarTokenAcesso(usuario: DadosUsuarioToken): string {
  return jwt.sign(usuario, CHAVE_SECRETA_JWT, { expiresIn: TEMPO_EXPIRACAO_TOKEN });
}

// POST /api/auth/register — Cadastro de novo estudante
router.post('/register', async (req: Request, res: Response) => {
  const { matricula, nome, email, senha, cargo } = req.body;

  if (!matricula || !nome || !email || !senha) {
    return res.status(400).json({ erro: 'Preencha matrícula, nome completo, e-mail e senha.' });
  }

  if (!supabase) {
    return res.status(503).json({ erro: 'Banco de dados ainda não configurado no .env.' });
  }

  const senhaHash = await bcrypt.hash(senha, CUSTO_HASH_BCRYPT);

  const { data: usuarioCriado, error } = await supabase
    .from('usuario')
    .insert([
      {
        matricula,
        nome_completo: nome,
        email,
        senha_hash: senhaHash,
        ativo: true,
      },
    ])
    .select('id_usuario, matricula, nome_completo, email')
    .single();

  if (error) {
    const ehDuplicidade = error.code === CODIGO_ERRO_DUPLICIDADE_POSTGRES;
    const mensagemErro = ehDuplicidade
      ? 'Matrícula ou e-mail já cadastrado no sistema.'
      : error.message;

    return res.status(ehDuplicidade ? 409 : 400).json({ erro: mensagemErro });
  }

  // Todo cadastro entra como ALUNO. Professor/Representante gera um pedido
  // que um administrador aprova ou recusa na tela "Usuários".
  const papelSolicitado = papelSolicitadoPorCargo(cargo);
  try {
    await atribuirPapel(usuarioCriado.id_usuario, 'ALUNO');

    if (papelSolicitado) {
      const idPapel = await buscarIdPapel(papelSolicitado);
      const { error: erroSolicitacao } = await supabase
        .from('solicitacao_papel')
        .insert([{ id_usuario: usuarioCriado.id_usuario, id_papel: idPapel }]);
      if (erroSolicitacao) throw new Error(erroSolicitacao.message);
    }
  } catch (erro) {
    console.error('Cadastro criado, mas falhou ao registrar papel/pedido:', erro);
    return res.status(500).json({
      erro: 'Conta criada, mas não foi possível registrar o perfil. Avise um administrador.',
    });
  }

  return res.status(201).json({
    mensagem: 'Cadastro realizado com sucesso!',
    solicitacao: papelSolicitado,
    usuario: {
      id_usuario: usuarioCriado.id_usuario,
      matricula: usuarioCriado.matricula,
      nome: usuarioCriado.nome_completo,
    },
  });
});

// POST /api/auth/login — Autenticação por matrícula e senha
router.post('/login', async (req: Request, res: Response) => {
  const { matricula, senha } = req.body;

  if (!matricula || !senha) {
    return res.status(400).json({ erro: 'Informe matrícula e senha.' });
  }

  if (!supabase) {
    return res.status(503).json({ erro: 'Banco de dados ainda não configurado no .env.' });
  }

  const { data: usuario, error } = await supabase
    .from('usuario')
    .select('id_usuario, matricula, nome_completo, senha_hash, ativo')
    .eq('matricula', matricula)
    .single();

  // A mesma mensagem para matrícula ou senha erradas não revela
  // a quem tenta adivinhar quais matrículas existem.
  if (error || !usuario || !usuario.ativo || !usuario.senha_hash) {
    return res.status(401).json({ erro: 'Matrícula ou senha inválidos.' });
  }

  const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
  if (!senhaValida) {
    return res.status(401).json({ erro: 'Matrícula ou senha inválidos.' });
  }

  const dadosToken: DadosUsuarioToken = {
    id_usuario: usuario.id_usuario,
    matricula: usuario.matricula,
    nome: usuario.nome_completo,
  };

  return res.status(200).json({
    token: gerarTokenAcesso(dadosToken),
    usuario: dadosToken,
  });
});

// GET /api/auth/eu — Dados da pessoa logada, papéis atuais e pedidos pendentes
router.get('/eu', verificarToken, async (req: RequisicaoAutenticada, res: Response) => {
  if (!supabase) {
    return res.status(503).json({ erro: 'Banco de dados ainda não configurado no .env.' });
  }

  const usuario = req.usuario!;

  try {
    const papeis = await buscarPapeis(usuario.id_usuario);

    const { data: pendentes, error } = await supabase
      .from('solicitacao_papel')
      .select('papel ( nome )')
      .eq('id_usuario', usuario.id_usuario)
      .eq('status', 'PENDENTE');
    if (error) throw new Error(error.message);

    return res.status(200).json({
      usuario,
      papeis,
      solicitacoesPendentes: (pendentes || []).map((linha: any) => linha.papel?.nome).filter(Boolean),
    });
  } catch {
    return res.status(503).json({ erro: 'Não foi possível carregar seus dados agora.' });
  }
});

export default router;