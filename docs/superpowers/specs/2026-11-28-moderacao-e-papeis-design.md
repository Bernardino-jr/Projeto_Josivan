# Moderação de materiais e gestão de papéis — Desenho

**Data:** 2026-11-28
**Status:** aprovado em conversa, aguardando revisão do documento

## 1. Objetivo

Hoje, para alguém virar moderador ou aprovar um material, seria preciso entrar no banco (Supabase). O objetivo é fazer tudo pelo próprio sistema:

- Quem se cadastra pode **pedir** um papel (Professor ou Representante). Um **administrador aprova ou recusa** o pedido pela tela "Usuários".
- **Professor, Moderador e Administrador** veem os materiais pendentes e **aprovam ou rejeitam** pela tela "Moderação".
- O aluno acompanha seus envios na tela **"Meus envios"**, com status e motivo da rejeição.

Também corrige uma falha atual: a rota `PATCH /api/materiais/:id/status` aceita qualquer usuário logado, então um aluno consegue aprovar o próprio material.

## 2. Decisões tomadas

| Tema | Decisão |
|---|---|
| Como alguém vira Professor/Moderador | Pede no cadastro; o administrador aprova ou recusa na tela "Usuários". |
| Opções do campo "Cargo" no cadastro | Aluno → ALUNO (direto). Representante → pede MODERADOR. Professor → pede PROFESSOR. "Dev" sai do cadastro. |
| Enquanto o pedido está pendente | A pessoa usa o sistema como ALUNO. |
| Quem modera | PROFESSOR, MODERADOR e ADMINISTRADOR. |
| Quem dá ou tira papéis | Somente ADMINISTRADOR. |
| Como o backend sabe o papel | Consulta `usuario_papel` no banco a cada pedido protegido. Os papéis **não** vão no token. |
| Retorno para o aluno | Tela "Meus envios" com status e motivo. O reenvio de material rejeitado fica para depois. |
| Primeiro administrador | Comando único `npm run criar-admin -- <matrícula>` na pasta `backend`. |

## 3. Banco de dados

Nova migration em `supabase/migrations/` (as antigas não são alteradas).

### 3.1 Nova tabela `solicitacao_papel`

| Coluna | Tipo | Regra |
|---|---|---|
| `id_solicitacao` | BIGINT identity | chave primária |
| `id_usuario` | BIGINT | FK `usuario`, `ON DELETE CASCADE` |
| `id_papel` | BIGINT | FK `papel` |
| `status` | VARCHAR(10) | `PENDENTE`, `APROVADA` ou `RECUSADA`; padrão `PENDENTE` |
| `id_admin_decisao` | BIGINT, nulo | FK `usuario`; preenchido ao decidir |
| `data_pedido` | TIMESTAMPTZ | padrão `now()` |
| `data_decisao` | TIMESTAMPTZ, nulo | preenchido ao decidir |

- Índice único parcial em `(id_usuario, id_papel) WHERE status = 'PENDENTE'`: no máximo um pedido pendente por papel.
- RLS ativado, sem políticas públicas: só o backend (chave `service_role`) acessa.

### 3.2 Ajuste em `pode_moderar()`

Passa a retornar verdadeiro também para PROFESSOR:
`tem_papel('PROFESSOR') OR tem_papel('MODERADOR') OR tem_papel('ADMINISTRADOR')`.

## 4. Backend

### 4.1 Porteiro de permissão

Em `backend/src/middlewares/authMiddleware.ts`, ao lado de `verificarToken`:

- `buscarPapeis(id_usuario)`: consulta `usuario_papel` + `papel` e devolve a lista de nomes (ex.: `['ALUNO', 'PROFESSOR']`).
- `exigirPapel(...papeis)`: middleware usado depois de `verificarToken`. Se o usuário não tiver nenhum dos papéis pedidos, responde **403** `{ erro: 'Você não tem permissão para esta ação.' }`. Se tiver, guarda os papéis em `req.papeis` e segue.
- Constante `PAPEIS_MODERACAO = ['PROFESSOR', 'MODERADOR', 'ADMINISTRADOR']`.

### 4.2 Cadastro — `POST /api/auth/register`

Passa a aceitar `cargo` (`aluno`, `representante` ou `professor`; qualquer outro valor vira `aluno`).

1. Cria o usuário (como hoje).
2. Dá o papel ALUNO em `usuario_papel`.
3. Se `cargo` for `representante` ou `professor`, cria um pedido `PENDENTE` de MODERADOR ou PROFESSOR em `solicitacao_papel`.
4. A resposta informa se há pedido pendente, para a tela mostrar o aviso.

### 4.3 Rotas

| Método e rota | Permissão | Comportamento |
|---|---|---|
| `GET /api/auth/eu` | logado | `{ usuario, papeis, solicitacoesPendentes }` |
| `GET /api/materiais/pendentes` | moderação | materiais `PENDENTE` com autor, disciplina, semestre, formato e link assinado do arquivo |
| `PATCH /api/materiais/:id/status` | moderação | igual a hoje, mais: só aceita material `PENDENTE`; **409** se o moderador for o autor; motivo obrigatório para `REJEITADO` |
| `GET /api/materiais/meus` | logado | materiais do próprio usuário (qualquer status), com motivo e data da última rejeição, vindos de `moderacao` |
| `GET /api/usuarios` | ADMINISTRADOR | usuários com papéis e pedidos pendentes; aceita `?busca=` (nome ou matrícula) |
| `PATCH /api/usuarios/solicitacoes/:id` | ADMINISTRADOR | corpo `{ decisao: 'APROVADA' \| 'RECUSADA' }`; ao aprovar, adiciona o papel em `usuario_papel`; só decide pedidos `PENDENTE` (senão **409**) |
| `PUT /api/usuarios/:id/papeis` | ADMINISTRADOR | corpo `{ papeis: [...] }`; substitui os papéis do usuário; **400** se a lista vier vazia ou com papel desconhecido; **409** se o admin tentar tirar o próprio ADMINISTRADOR |

As rotas de usuários ficam em um arquivo novo, `backend/src/routes/usuarioRoutes.ts`, registrado em `server.ts` como `/api/usuarios`.

### 4.4 Primeiro administrador

Script `backend/src/scripts/criarAdmin.ts` e comando `npm run criar-admin -- <matrícula>`. Ele procura o usuário pela matrícula e dá o papel ADMINISTRADOR (sem duplicar, caso já tenha). Se a matrícula não existir, mostra um erro e não faz nada.

## 5. Frontend

### 5.1 Sessão e menu

- `src/services/api.ts` ganha uma função para chamar `GET /auth/eu` com o token.
- A `Navbar` mostra os links conforme os papéis:

| Link | Quem vê |
|---|---|
| Repositório | todos |
| Meus envios | todos |
| Moderação (contador de pendentes) | Professor, Moderador, Admin |
| Usuários (contador de pedidos) | Admin |

- Em `src/Rotas.tsx`, as rotas `/meus-envios`, `/moderacao` e `/usuarios` ficam protegidas: quem não tem o papel é levado para `/repositorio`. O backend continua sendo a proteção real.

### 5.2 Cadastro (`Login.tsx`)

- Campo "Cargo" com **Aluno, Representante e Professor**.
- Ao escolher Representante ou Professor, aparece: *"Você entrará como Aluno até um administrador aprovar seu pedido."*

### 5.3 Tela "Moderação" (`/moderacao`)

- Tabela no estilo do Repositório: título, disciplina, autor, data, formato e o botão **Abrir**.
- Botões **Aprovar** e **Rejeitar**. Rejeitar abre uma janela que exige o motivo.
- Após decidir, o item sai da lista. No material do próprio moderador, os botões ficam desativados.

### 5.4 Tela "Usuários" (`/usuarios`)

- **Pedidos pendentes** no topo: "Fulano pediu PROFESSOR", com **Aprovar** e **Recusar**.
- **Todos os usuários** embaixo: nome, matrícula, e-mail e caixas de marcar ALUNO, PROFESSOR, MODERADOR e ADMINISTRADOR, com botão **Salvar** por linha. A caixa ADMINISTRADOR do próprio admin fica travada.
- Busca por nome ou matrícula.

### 5.5 Tela "Meus envios" (`/meus-envios`)

- Tabela com título, data de envio e status em etiqueta colorida: Pendente (amarelo), Aprovado (verde), Rejeitado (vermelho).
- Nos rejeitados, mostra o motivo e a data da rejeição.

## 6. Tratamento de erros

- **401:** sessão expirada → limpa a sessão e volta para o login.
- **403:** mostra "Você não tem permissão para isso".
- **400 e 409:** mostram a mensagem `erro` vinda do backend.
- **Resposta que não é JSON:** mostra o código HTTP (padrão que já existe no cadastro).
- **Falha de rede de verdade:** mostra "Erro de conexão com o servidor".

## 7. Testes

Mesmo formato dos testes atuais em `tests/` (`node --test`, arquivos `.test.cjs`):

- `exigirPapel`: aluno recebe 403; professor passa; usuário que perdeu o papel recebe 403 já no pedido seguinte.
- Cadastro: `cargo = professor` cria ALUNO + pedido PROFESSOR pendente; `cargo = aluno` não cria pedido.
- Moderação: autor não aprova o próprio material (409); rejeitar sem motivo dá 400; material que não está pendente dá 409.
- Usuários: aprovar um pedido adiciona o papel; admin não consegue tirar o próprio ADMINISTRADOR (409).

## 8. Fora do escopo

- Reenviar material rejeitado.
- Arquivar materiais aprovados (o banco permite, mas não haverá tela agora).
- Avisar por e-mail sobre decisões.
- Histórico completo de moderação na tela.
