-- =============================================================================
-- MIGRATION 0010 — PEDIDOS DE PAPEL E MODERAÇÃO POR PROFESSORES
-- -----------------------------------------------------------------------------
-- 1. SOLICITACAO_PAPEL: quem se cadastra como Professor ou Representante pede
--    um papel (PROFESSOR ou MODERADOR). Um administrador aprova ou recusa
--    o pedido pela tela "Usuários" do sistema.
-- 2. pode_moderar(): professores também moderam materiais.
-- 3. Usuários que ainda não têm nenhum papel recebem ALUNO.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.solicitacao_papel (
  id_solicitacao    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_usuario        BIGINT      NOT NULL,
  id_papel          BIGINT      NOT NULL,
  status            VARCHAR(10) NOT NULL DEFAULT 'PENDENTE',
  id_admin_decisao  BIGINT,
  data_pedido       TIMESTAMPTZ NOT NULL DEFAULT now(),
  data_decisao      TIMESTAMPTZ,
  CONSTRAINT ck_solicitacao_papel_status
    CHECK (status IN ('PENDENTE', 'APROVADA', 'RECUSADA')),
  CONSTRAINT fk_solicitacao_papel_usuario FOREIGN KEY (id_usuario)
    REFERENCES public.usuario (id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_solicitacao_papel_papel FOREIGN KEY (id_papel)
    REFERENCES public.papel (id_papel) ON DELETE RESTRICT,
  CONSTRAINT fk_solicitacao_papel_admin FOREIGN KEY (id_admin_decisao)
    REFERENCES public.usuario (id_usuario) ON DELETE SET NULL
);

-- No máximo UM pedido pendente por pessoa e por papel.
CREATE UNIQUE INDEX IF NOT EXISTS uq_solicitacao_papel_pendente
  ON public.solicitacao_papel (id_usuario, id_papel)
  WHERE status = 'PENDENTE';

CREATE INDEX IF NOT EXISTS idx_solicitacao_papel_status
  ON public.solicitacao_papel (status);

-- Só o back-end (chave service_role) acessa esta tabela.
ALTER TABLE public.solicitacao_papel ENABLE ROW LEVEL SECURITY;

-- Professores, moderadores e administradores podem moderar materiais.
CREATE OR REPLACE FUNCTION public.pode_moderar()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.tem_papel('PROFESSOR')
      OR public.tem_papel('MODERADOR')
      OR public.tem_papel('ADMINISTRADOR');
$$;

-- Todo usuário sem papel passa a ser ALUNO.
INSERT INTO public.usuario_papel (id_usuario, id_papel)
SELECT u.id_usuario, p.id_papel
FROM public.usuario u
CROSS JOIN public.papel p
WHERE p.nome = 'ALUNO'
  AND NOT EXISTS (
    SELECT 1 FROM public.usuario_papel up WHERE up.id_usuario = u.id_usuario
  );

NOTIFY pgrst, 'reload schema';
