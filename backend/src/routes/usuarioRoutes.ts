import { Router, Response } from 'express';
import { supabase } from '../config/supabase';
import { verificarToken, exigirPapel, RequisicaoAutenticada } from '../middlewares/authMiddleware';
import { atribuirPapel, buscarIdPapel } from '../services/papeis';
import { NomePapel, PAPEIS, validarNovosPapeis } from '../services/regrasPapeis';

// Todas as rotas deste arquivo são exclusivas do ADMINISTRADOR.
// O "supabase!" abaixo é seguro: sem banco, exigirPapel já responde 503 antes.
const router = Router();
router.use(verificarToken, exigirPapel('ADMINISTRADOR'));

const DECISOES_SOLICITACAO = ['APROVADA', 'RECUSADA'];

// 1. GET /api/usuarios?busca= — Usuários com papéis + pedidos pendentes
router.get('/', async (req: RequisicaoAutenticada, res: Response) => {
  const busca = String(req.query.busca ?? '').trim();

  let consulta = supabase!
    .from('usuario')
    .select('id_usuario, matricula, nome_completo, email, ativo, usuario_papel ( papel ( nome ) )')
    .order('nome_completo', { ascending: true });

  if (busca) {
    // Remove caracteres que têm significado especial no filtro "or" do PostgREST.
    const termo = busca.replace(/[,()%*]/g, ' ').trim();
    consulta = consulta.or(`nome_completo.ilike.%${termo}%,matricula.ilike.%${termo}%`);
  }

  const { data: usuarios, error } = await consulta;
  if (error) {
    return res.status(400).json({ erro: error.message });
  }

  const { data: solicitacoes, error: erroSolicitacoes } = await supabase!
    .from('solicitacao_papel')
    .select('id_solicitacao, data_pedido, papel ( nome ), usuario!fk_solicitacao_papel_usuario ( id_usuario, nome_completo, matricula )')
    .eq('status', 'PENDENTE')
    .order('data_pedido', { ascending: true });

  if (erroSolicitacoes) {
    return res.status(400).json({ erro: erroSolicitacoes.message });
  }

  return res.status(200).json({
    usuarios: (usuarios || []).map(({ usuario_papel, ...usuario }: any) => ({
      ...usuario,
      papeis: (usuario_papel || []).map((linha: any) => linha.papel?.nome).filter(Boolean),
    })),
    solicitacoes: (solicitacoes || []).map((solicitacao: any) => ({
      id_solicitacao: solicitacao.id_solicitacao,
      data_pedido: solicitacao.data_pedido,
      papel: solicitacao.papel?.nome,
      usuario: solicitacao.usuario,
    })),
  });
});

// 2. PATCH /api/usuarios/solicitacoes/:id — Aprovar ou recusar um pedido de papel
router.patch('/solicitacoes/:id', async (req: RequisicaoAutenticada, res: Response) => {
  const idSolicitacao = Number(req.params.id);
  const { decisao } = req.body;

  if (!DECISOES_SOLICITACAO.includes(decisao)) {
    return res.status(400).json({ erro: 'Decisão inválida. Use APROVADA ou RECUSADA.' });
  }

  // Só decide pedidos ainda pendentes (evita decidir duas vezes).
  const { data: solicitacao, error } = await supabase!
    .from('solicitacao_papel')
    .update({
      status: decisao,
      id_admin_decisao: req.usuario!.id_usuario,
      data_decisao: new Date().toISOString(),
    })
    .eq('id_solicitacao', idSolicitacao)
    .eq('status', 'PENDENTE')
    .select('id_usuario, papel ( nome )')
    .maybeSingle();

  if (error) {
    return res.status(400).json({ erro: error.message });
  }
  if (!solicitacao) {
    return res.status(409).json({ erro: 'Este pedido não existe ou já foi decidido.' });
  }

  if (decisao === 'APROVADA') {
    const nomePapel = (solicitacao as any).papel?.nome as NomePapel;
    try {
      await atribuirPapel(solicitacao.id_usuario, nomePapel);
    } catch (erro) {
      // Desfaz a decisão para o pedido voltar à fila e poder ser aprovado de novo.
      await supabase!
        .from('solicitacao_papel')
        .update({ status: 'PENDENTE', id_admin_decisao: null, data_decisao: null })
        .eq('id_solicitacao', idSolicitacao);
      return res.status(500).json({ erro: 'Não foi possível conceder o papel. Tente novamente.' });
    }
  }

  return res.status(200).json({
    mensagem: decisao === 'APROVADA' ? 'Pedido aprovado.' : 'Pedido recusado.',
  });
});

// 3. PUT /api/usuarios/:id/papeis — Define diretamente os papéis de um usuário
router.put('/:id/papeis', async (req: RequisicaoAutenticada, res: Response) => {
  const idAlvo = Number(req.params.id);
  const { papeis } = req.body;

  const erroRegra = validarNovosPapeis({ papeis, idAlvo, idAdmin: req.usuario?.id_usuario });
  if (erroRegra) {
    return res.status(erroRegra.status).json({ erro: erroRegra.erro });
  }

  const { data: usuario } = await supabase!
    .from('usuario')
    .select('id_usuario')
    .eq('id_usuario', idAlvo)
    .maybeSingle();
  if (!usuario) {
    return res.status(404).json({ erro: 'Usuário não encontrado.' });
  }

  const papeisNovos = papeis as NomePapel[];

  try {
    // Adiciona primeiro e remove depois: se algo falhar no meio,
    // a pessoa fica com papéis a mais, nunca sem nenhum.
    for (const nome of papeisNovos) {
      await atribuirPapel(idAlvo, nome);
    }

    const papeisRemover = PAPEIS.filter((nome) => !papeisNovos.includes(nome));
    const idsRemover = await Promise.all(papeisRemover.map(buscarIdPapel));
    const { error } = await supabase!
      .from('usuario_papel')
      .delete()
      .eq('id_usuario', idAlvo)
      .in('id_papel', idsRemover);
    if (error) throw new Error(error.message);
  } catch {
    return res.status(500).json({ erro: 'Não foi possível salvar os papéis. Tente novamente.' });
  }

  // Pedidos pendentes de papéis que a pessoa acabou de ganhar deixam de fazer sentido.
  const idsGanhos = await Promise.all(papeisNovos.map(buscarIdPapel));
  await supabase!
    .from('solicitacao_papel')
    .update({
      status: 'APROVADA',
      id_admin_decisao: req.usuario!.id_usuario,
      data_decisao: new Date().toISOString(),
    })
    .eq('id_usuario', idAlvo)
    .eq('status', 'PENDENTE')
    .in('id_papel', idsGanhos);

  return res.status(200).json({ mensagem: 'Papéis atualizados.', papeis: papeisNovos });
});

export default router;
