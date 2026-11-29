# Moderação e Papéis — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir pedir papel no cadastro, o administrador decidir papéis pela tela "Usuários", professores/moderadores/admins moderarem materiais pela tela "Moderação" e o aluno acompanhar a tela "Meus envios", sem acessar o banco.

**Architecture:** As regras de permissão e validação ficam em funções puras em `backend/src/services/regrasPapeis.ts` (testáveis sem banco). O middleware `exigirPapel` consulta `usuario_papel` a cada pedido protegido. As rotas novas ficam em `materialRoutes.ts` (pendentes/meus) e no novo `usuarioRoutes.ts`. No frontend, um hook `useSessao` busca `GET /api/auth/eu`; a Navbar e as rotas usam os papéis retornados.

**Tech Stack:** Express 5 + TypeScript (tsx), Supabase JS (service role), React + React Router + Tailwind (Vite), testes com `node --test` + esbuild (padrão de `tests/*.test.cjs`).

Spec: `docs/superpowers/specs/2026-11-28-moderacao-e-papeis-design.md`

---

## Mapa de arquivos

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `supabase/migrations/20261128000010_solicitacao_papel.sql` | criar | tabela `solicitacao_papel`, `pode_moderar()` com PROFESSOR, papel ALUNO para usuários sem papel |
| `backend/src/services/regrasPapeis.ts` | criar | constantes de papéis e funções puras de regra |
| `backend/src/services/papeis.ts` | criar | acesso ao banco: `buscarPapeis`, `atribuirPapel` |
| `backend/src/middlewares/authMiddleware.ts` | alterar | `criarExigirPapel` / `exigirPapel` |
| `backend/src/routes/authRoutes.ts` | alterar | cadastro com papel + pedido; `GET /eu` |
| `backend/src/routes/materialRoutes.ts` | alterar | `GET /pendentes`, `GET /meus`, PATCH protegido |
| `backend/src/routes/usuarioRoutes.ts` | criar | `GET /`, `PATCH /solicitacoes/:id`, `PUT /:id/papeis` |
| `backend/src/server.ts` | alterar | registrar `/api/usuarios` |
| `backend/src/scripts/criarAdmin.ts` + `package.json` | criar/alterar | `npm run criar-admin -- <matrícula>` |
| `src/services/api.ts` | alterar | `requisicaoAutenticada`, tipos de sessão, `PAPEIS_MODERACAO` |
| `src/services/useSessao.ts` | criar | hook que carrega `GET /auth/eu` |
| `src/components/Navbar.tsx` | alterar | links conforme papéis |
| `src/Rotas.tsx` | alterar | rotas novas protegidas por papel |
| `src/Pages/Login.tsx` | alterar | cargo sem "Dev" + aviso de pedido |
| `src/Pages/Moderacao.tsx` | criar | lista pendentes, aprovar/rejeitar com motivo |
| `src/Pages/Usuarios.tsx` | criar | pedidos pendentes e edição de papéis |
| `src/Pages/MeusEnvios.tsx` | criar | meus materiais com status e motivo |
| `tests/regras-papeis.test.cjs` | criar | testes das regras e do middleware |

---

### Task 1: Migration do banco

**Files:** Create `supabase/migrations/20261128000010_solicitacao_papel.sql`

- [ ] Criar a tabela `solicitacao_papel` (colunas da spec §3.1), check de `status`, índice único parcial `(id_usuario, id_papel) WHERE status = 'PENDENTE'`, `ENABLE ROW LEVEL SECURITY` sem políticas.
- [ ] `CREATE OR REPLACE FUNCTION public.pode_moderar()` incluindo `tem_papel('PROFESSOR')`.
- [ ] Inserir papel ALUNO para todo usuário que não tem nenhum papel.
- [ ] `NOTIFY pgrst, 'reload schema';`

### Task 2: Regras puras de papéis (TDD)

**Files:** Create `backend/src/services/regrasPapeis.ts`; Test `tests/regras-papeis.test.cjs`

Funções:
- `PAPEIS = ['ALUNO','PROFESSOR','MODERADOR','ADMINISTRADOR']`, `PAPEIS_MODERACAO = ['PROFESSOR','MODERADOR','ADMINISTRADOR']`
- `papelSolicitadoPorCargo(cargo) → 'PROFESSOR' | 'MODERADOR' | null` (`professor`→PROFESSOR, `representante`→MODERADOR, resto→null)
- `temAlgumPapel(papeisUsuario, exigidos) → boolean`
- `validarModeracao({ material, idModerador, status, motivo }) → { status: number, erro: string } | null` — 400 status inválido; 400 rejeitar sem motivo; 404 sem material; 409 autor = moderador; 409 material não PENDENTE.
- `validarNovosPapeis({ papeis, idAlvo, idAdmin }) → erro | null` — 400 lista vazia/desconhecido; 409 admin tirando o próprio ADMINISTRADOR.

- [ ] Escrever os testes (casos acima) → rodar `node --test tests/regras-papeis.test.cjs` → FAIL (arquivo não existe).
- [ ] Implementar → rodar → PASS.

### Task 3: Middleware `exigirPapel` (TDD)

**Files:** Modify `backend/src/middlewares/authMiddleware.ts`; Create `backend/src/services/papeis.ts`; Test `tests/regras-papeis.test.cjs`

- `criarExigirPapel(buscar)(...exigidos)` → middleware: chama `buscar(req.usuario.id_usuario)`; sem papel → 403 `Você não tem permissão para esta ação.`; com papel → `req.papeis = papeis; next()`; erro do banco → 503.
- `exigirPapel = criarExigirPapel(buscarPapeis)`.

- [ ] Testes: aluno → 403; professor → next; usuário que perdeu o papel → 403 na chamada seguinte (o `buscar` falso muda de resposta entre chamadas). FAIL → implementar → PASS.

### Task 4: Cadastro e `GET /auth/eu`

**Files:** Modify `backend/src/routes/authRoutes.ts`

- [ ] Após criar o usuário: `atribuirPapel(id, 'ALUNO')`; se `papelSolicitadoPorCargo(cargo)` → insert em `solicitacao_papel`. Resposta inclui `solicitacao: 'PROFESSOR' | 'MODERADOR' | null`.
- [ ] `GET /eu` (verificarToken): `{ usuario, papeis, solicitacoesPendentes: string[] }`.

### Task 5: Rotas de material

**Files:** Modify `backend/src/routes/materialRoutes.ts`

- [ ] Extrair `anexarLinkAssinado(material)` (reuso no GET / e no /pendentes).
- [ ] `GET /pendentes` (verificarToken, exigirPapel(...PAPEIS_MODERACAO)) com autor (`usuario!material_id_usuario_autor_fkey(nome_completo, matricula)`).
- [ ] `GET /meus` (verificarToken): materiais do autor + última rejeição de `moderacao`.
- [ ] `PATCH /:id/status` com `exigirPapel` e `validarModeracao`. As rotas `/pendentes` e `/meus` são declaradas antes de `/:id/status`.

### Task 6: Rotas de usuários + server

**Files:** Create `backend/src/routes/usuarioRoutes.ts`; Modify `backend/src/server.ts`

- [ ] `GET /` com `?busca=` → usuários + papéis + pedidos pendentes (+ lista `solicitacoes` pendentes com nome).
- [ ] `PATCH /solicitacoes/:id` `{ decisao }` → 409 se não PENDENTE; ao aprovar, `atribuirPapel`.
- [ ] `PUT /:id/papeis` `{ papeis }` → `validarNovosPapeis`; apaga e reinsere em `usuario_papel`.
- [ ] Registrar `app.use('/api/usuarios', usuarioRoutes)`.

### Task 7: Script do primeiro administrador

**Files:** Create `backend/src/scripts/criarAdmin.ts`; Modify `backend/package.json`

- [ ] Script `"criar-admin": "tsx src/scripts/criarAdmin.ts"`; procura matrícula, `atribuirPapel(id,'ADMINISTRADOR')`, sai com código 1 se não achar.
- [ ] Verificar: `npx tsc --noEmit` no backend sem erros.

### Task 8: Frontend — sessão, Navbar, rotas, cadastro

**Files:** Modify `src/services/api.ts`, `src/components/Navbar.tsx`, `src/Rotas.tsx`, `src/Pages/Login.tsx`; Create `src/services/useSessao.ts`

- [ ] `requisicaoAutenticada(caminho, opcoes)` → adiciona `Authorization`, trata 401 (encerra sessão e manda ao login), converte erro em `Error(mensagem)` (403 → "Você não tem permissão para isso"; não-JSON → código HTTP).
- [ ] `useSessao()` → `{ sessao, carregando }`.
- [ ] Navbar com links Repositório / Meus envios / Moderação / Usuários conforme papéis; testes existentes de `sair.test.cjs` devem continuar passando.
- [ ] `RotaComPapel` em `Rotas.tsx`.
- [ ] Login: remover "Dev", aviso para representante/professor, mensagem de sucesso indicando pedido pendente.

### Task 9: Telas novas

**Files:** Create `src/Pages/Moderacao.tsx`, `src/Pages/Usuarios.tsx`, `src/Pages/MeusEnvios.tsx`

- [ ] Moderação: tabela, Abrir, Aprovar, Rejeitar (janela com motivo obrigatório), botões desativados no próprio material.
- [ ] Usuários: pedidos pendentes (Aprovar/Recusar), busca, tabela com caixas de papel + Salvar; ADMINISTRADOR do próprio admin travado.
- [ ] Meus envios: tabela com etiqueta de status e motivo.

### Task 10: Verificação final

- [ ] `node --test tests/` → todos passam.
- [ ] `npx tsc --noEmit` no backend e `npx tsc --noEmit -p .` (ou `npm run build`) no frontend.
- [ ] Testar as rotas no backend rodando (requer a migration aplicada no Supabase).
