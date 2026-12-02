import { Router, Request, Response } from 'express';
import multer from 'multer';
import { supabase } from '../config/supabase';
import { verificarToken, exigirPapel, RequisicaoAutenticada } from '../middlewares/authMiddleware';
import { PAPEIS_MODERACAO, validarModeracao } from '../services/regrasPapeis';

const router = Router();

// 4 MB: a Vercel recusa requisições acima de 4,5 MB.
const LIMITE_TAMANHO_ARQUIVO_BYTES = 4 * 1024 * 1024;
const BUCKET_STORAGE = 'materiais';
const TEMPO_EXPIRACAO_LINK_SEGUNDOS = 60 * 10; // 10 minutos
const TIPOS_MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
];
const CAMPOS_MATERIAL = `
  id_material,
  titulo,
  descricao,
  tipo_material,
  status,
  data_envio,
  id_usuario_autor,
  material_turma (
    turma (
      semestre,
      disciplina ( nome )
    )
  ),
  arquivo (
    nome_arquivo,
    caminho_arquivo
  )
`;

const uploadArquivo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITE_TAMANHO_ARQUIVO_BYTES },
  fileFilter: (_req, file, callback) => {
    const formatoValido = TIPOS_MIME_PERMITIDOS.includes(file.mimetype);
    if (!formatoValido) {
      return callback(new Error('Formato não permitido. Envie apenas PDF, JPG, JPEG, PNG ou TXT.'));
    }
    callback(null, true);
  },
});

// Gera URL assinada temporária (10 min) para o bucket privado 'materiais'
// e simplifica a turma para o formato que o front-end usa.
async function anexarLinkAssinado(material: any) {
  const registroArquivo = material.arquivo?.[0];
  let urlDownload: string | null = null;

  if (registroArquivo?.caminho_arquivo) {
    const { data: linkAssinado } = await supabase!.storage
      .from(BUCKET_STORAGE)
      .createSignedUrl(registroArquivo.caminho_arquivo, TEMPO_EXPIRACAO_LINK_SEGUNDOS);

    urlDownload = linkAssinado?.signedUrl || null;
  }

  return {
    ...material,
    turma: material.material_turma?.[0]?.turma || null,
    url_download: urlDownload,
  };
}

// O prefixo com a data em milissegundos evita que dois arquivos com o mesmo
// nome se sobrescrevam no bucket.
function gerarNomeUnicoArquivo(nomeOriginal: string): string {
  const nomeSanitizado = nomeOriginal.replace(/\s+/g, '_');
  return `${Date.now()}-${nomeSanitizado}`;
}

// 1. GET /api/materiais — Lista materiais aprovados com links assinados temporários
// Rota pública: não exige login.
router.get('/', async (req: Request, res: Response) => {
  if (!supabase) {
    return res.status(503).json({ erro: 'Banco de dados ainda não configurado no .env.' });
  }

  const { busca, formato } = req.query;

  let consulta = supabase
    .from('material')
    .select(CAMPOS_MATERIAL)
    .eq('status', 'APROVADO')
    .order('data_envio', { ascending: false });

  if (formato && formato !== 'Todos') {
    consulta = consulta.eq('tipo_material', String(formato));
  }

  if (busca) {
    consulta = consulta.ilike('titulo', `%${String(busca)}%`);
  }

  const { data: materiais, error } = await consulta;

  if (error) {
    return res.status(400).json({ erro: error.message });
  }

  const materiaisComUrlAssinada = await Promise.all((materiais || []).map(anexarLinkAssinado));

  return res.status(200).json(materiaisComUrlAssinada);
});

// 2. POST /api/materiais — Envio de novo material + Upload + Vínculo em material_turma
router.post(
  '/',
  verificarToken,
  uploadArquivo.single('arquivo'),
  async (req: RequisicaoAutenticada, res: Response) => {
    const { titulo, descricao, tipo_material, id_turma } = req.body;
    const arquivoEnviado = req.file;

    if (!titulo || !descricao || !id_turma || !arquivoEnviado) {
      return res.status(400).json({
        erro: 'Título, assunto/descrição, turma e arquivo são obrigatórios.',
      });
    }

    if (!supabase) {
      return res.status(503).json({ erro: 'Banco de dados ainda não configurado no .env.' });
    }

    const caminhoNoBucket = gerarNomeUnicoArquivo(arquivoEnviado.originalname);

    // Passo A: Upload do arquivo físico para o bucket privado 'materiais'
    const { error: erroStorage } = await supabase.storage
      .from(BUCKET_STORAGE)
      .upload(caminhoNoBucket, arquivoEnviado.buffer, {
        contentType: arquivoEnviado.mimetype,
      });

    if (erroStorage) {
      return res.status(500).json({ erro: `Falha no upload do arquivo: ${erroStorage.message}` });
    }

    // Passo B: Salva metadados na tabela 'material' (sem id_turma)
    const { data: materialCriado, error: erroMaterial } = await supabase
      .from('material')
      .insert([
        {
          id_usuario_autor: req.usuario?.id_usuario,
          titulo,
          descricao,
          tipo_material: tipo_material || 'PDF',
          status: 'PENDENTE',
        },
      ])
      .select('id_material, titulo, status')
      .single();

    if (erroMaterial || !materialCriado) {
      return res.status(400).json({ erro: erroMaterial?.message || 'Erro ao salvar material.' });
    }

    // Passo C: Vincula o material à turma na tabela associativa 'material_turma'
    const { error: erroTurma } = await supabase.from('material_turma').insert([
      {
        id_material: materialCriado.id_material,
        id_turma: Number(id_turma),
      },
    ]);

    if (erroTurma) {
      return res.status(400).json({ erro: `Erro ao vincular turma: ${erroTurma.message}` });
    }

    // Passo D: Salva apenas o caminho relativo do arquivo no bucket privado
    await supabase.from('arquivo').insert([
      {
        id_material: materialCriado.id_material,
        nome_arquivo: arquivoEnviado.originalname,
        caminho_arquivo: caminhoNoBucket,
        tipo_mime: arquivoEnviado.mimetype,
        tamanho_bytes: arquivoEnviado.size,
      },
    ]);

    return res.status(201).json({
      mensagem: 'Material enviado com sucesso! Aguardando aprovação de um moderador.',
      material: materialCriado,
    });
  }
);

// 3. GET /api/materiais/pendentes — Fila de moderação (Professor, Moderador, Admin)
// Nas rotas com exigirPapel, o "supabase!" é seguro: sem banco, o middleware já responde 503.
router.get(
  '/pendentes',
  verificarToken,
  exigirPapel(...PAPEIS_MODERACAO),
  async (_req: RequisicaoAutenticada, res: Response) => {
    const { data: materiais, error } = await supabase!
      .from('material')
      .select(`${CAMPOS_MATERIAL}, autor:usuario!fk_material_autor ( nome_completo, matricula )`)
      .eq('status', 'PENDENTE')
      .order('data_envio', { ascending: true });

    if (error) {
      return res.status(400).json({ erro: error.message });
    }

    return res.status(200).json(await Promise.all((materiais || []).map(anexarLinkAssinado)));
  }
);

// 4. GET /api/materiais/meus — Materiais enviados pela pessoa logada, com o motivo da rejeição
router.get('/meus', verificarToken, async (req: RequisicaoAutenticada, res: Response) => {
  if (!supabase) {
    return res.status(503).json({ erro: 'Banco de dados ainda não configurado no .env.' });
  }

  const { data: materiais, error } = await supabase
    .from('material')
    .select(`
      id_material,
      titulo,
      descricao,
      tipo_material,
      status,
      data_envio,
      moderacao ( status_novo, motivo, data_moderacao )
    `)
    .eq('id_usuario_autor', req.usuario!.id_usuario)
    .order('data_envio', { ascending: false });

  if (error) {
    return res.status(400).json({ erro: error.message });
  }

  // Um material pode ter vários registros de moderação; o motivo mostrado
  // é o da rejeição mais recente.
  const resultado = (materiais || []).map(({ moderacao, ...material }: any) => {
    const ultimaRejeicao = (moderacao || [])
      .filter((registro: any) => registro.status_novo === 'REJEITADO')
      .sort((a: any, b: any) => String(b.data_moderacao).localeCompare(String(a.data_moderacao)))[0];

    return {
      ...material,
      motivo_rejeicao: material.status === 'REJEITADO' ? ultimaRejeicao?.motivo ?? null : null,
      data_rejeicao: material.status === 'REJEITADO' ? ultimaRejeicao?.data_moderacao ?? null : null,
    };
  });

  return res.status(200).json(resultado);
});

// 5. PATCH /api/materiais/:id/status — Aprovar ou Rejeitar (Professor, Moderador, Admin)
router.patch(
  '/:id/status',
  verificarToken,
  exigirPapel(...PAPEIS_MODERACAO),
  async (req: RequisicaoAutenticada, res: Response) => {
    const idMaterial = Number(req.params.id);
    const { status, motivo } = req.body;

    const { data: materialAtual } = await supabase!
      .from('material')
      .select('status, id_usuario_autor')
      .eq('id_material', idMaterial)
      .maybeSingle();

    const erroRegra = validarModeracao({
      material: materialAtual,
      idModerador: req.usuario?.id_usuario,
      status,
      motivo,
    });
    if (erroRegra) {
      return res.status(erroRegra.status).json({ erro: erroRegra.erro });
    }

    // O filtro por status evita que dois moderadores decidam o mesmo material ao mesmo tempo.
    const { data: materialAtualizado, error: erroUpdate } = await supabase!
      .from('material')
      .update({ status })
      .eq('id_material', idMaterial)
      .eq('status', 'PENDENTE')
      .select('id_material, titulo, status')
      .maybeSingle();

    if (erroUpdate) {
      return res.status(400).json({ erro: erroUpdate.message });
    }
    if (!materialAtualizado) {
      return res.status(409).json({ erro: 'Este material já foi moderado.' });
    }

    const { error: erroHistorico } = await supabase!.from('moderacao').insert([
      {
        id_material: idMaterial,
        id_moderador: req.usuario!.id_usuario,
        status_anterior: 'PENDENTE',
        status_novo: status,
        motivo: status === 'REJEITADO' ? String(motivo).trim() : null,
      },
    ]);
    if (erroHistorico) {
      console.error('Falha ao gravar histórico de moderação:', erroHistorico.message);
    }

    return res.status(200).json({
      mensagem: `Material marcado como ${status}.`,
      material: materialAtualizado,
    });
  }
);

export default router;
