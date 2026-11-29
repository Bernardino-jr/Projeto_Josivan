<div align="center">

<img src="public/aba.png" alt="Brasão UNINASSAU" width="110" />

# Repositório Acadêmico ADS

**Acervo colaborativo de materiais de estudo, feito por alunos para alunos.**

O curso de Análise e Desenvolvimento de Sistemas da UNINASSAU compartilha resumos, apostilas e exercícios num só lugar. Professores e moderadores revisam cada material antes de publicar.

[**🌐 Acessar o sistema**](https://acervo-ads-uninassau.vercel.app) · [Como rodar](#-como-rodar-localmente) · [API](#-api) · [Banco de dados](#-banco-de-dados)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

</div>

---

## 📚 Sobre o projeto

Os materiais da turma ficavam espalhados em grupos de WhatsApp e pastas pessoais. O **Repositório Acadêmico** reúne tudo num acervo pesquisável e organizado por disciplina e período. Há um controle de qualidade: **todo material enviado passa por moderação** antes de aparecer para os outros.

### Funcionalidades

| | Funcionalidade | Quem usa |
|---|---|---|
| 🔐 | Cadastro e login por **matrícula** e senha | Todos |
| 🔎 | Busca por título, assunto ou disciplina, com filtro por formato (PDF, vídeo, texto) | Todos |
| 📤 | Envio de materiais (PDF, JPG, PNG ou TXT, até 4 MB) | Todos |
| 📋 | **Meus envios**: acompanhar se o material está pendente, aprovado ou rejeitado, e por quê | Todos |
| ✅ | **Moderação**: abrir, aprovar ou rejeitar materiais pendentes, com motivo obrigatório | Professor, Moderador, Admin |
| 👥 | **Usuários**: aprovar pedidos de perfil e definir os papéis de cada pessoa | Administrador |

### Papéis e permissões

```
ALUNO ──────────► vê e envia materiais, acompanha os próprios envios
PROFESSOR ──────► + modera materiais
MODERADOR ──────► + modera materiais            (perfil "Representante" no cadastro)
ADMINISTRADOR ──► + modera materiais + gerencia usuários e papéis
```

- Todo cadastro entra como **ALUNO**.
- Quem se cadastra como **Professor** ou **Representante** gera um **pedido de papel**, que um administrador aprova ou recusa pela tela **Usuários**. Até lá, a pessoa usa o sistema como aluno.
- Ninguém modera o **próprio** material.
- As permissões são conferidas no banco **a cada requisição**. Promover ou remover alguém vale na hora, sem precisar sair e entrar.

---

## 🏗️ Arquitetura

```mermaid
flowchart LR
    U([Navegador]) -->|páginas| F[Front-end<br/>React + Vite]
    F -->|/api/*| B[Back-end<br/>Express]
    B -->|consultas| DB[(Supabase<br/>PostgreSQL)]
    B -->|arquivos| ST[(Supabase<br/>Storage)]
```

- **Front-end:** React 19 + TypeScript + Tailwind CSS 4, empacotado pelo Vite.
- **Back-end:** Express 5 + TypeScript. Faz o login com bcrypt e JWT (validade de 8 horas), confere as permissões e conversa com o Supabase usando a chave `service_role`.
- **Banco:** PostgreSQL no Supabase, com Row Level Security ativado. Os arquivos ficam num bucket **privado**, e o download usa links assinados que expiram em 10 minutos.
- **Produção (Vercel):** página e API ficam no **mesmo endereço**. A pasta `dist/` é servida como site estático e `/api/*` é uma Função da Vercel que roda o mesmo Express.
- **Local:** o Vite (porta 4000) repassa `/api` para o back-end (porta 3333), então o código do front é idêntico nos dois ambientes.

### Estrutura de pastas

```
.
├── src/                      # Front-end (React)
│   ├── Pages/                # Telas: Login, Repositorio, MeusEnvios, Moderacao, Usuarios
│   ├── components/           # Navbar, Pagina, Modal, Filtros, Tabs, LinhaMaterial...
│   ├── services/             # api.ts (chamadas à API) e useSessao.ts (usuário e papéis)
│   └── Rotas.tsx             # Rotas públicas, privadas e por papel
├── backend/                  # Back-end (Express)
│   └── src/
│       ├── app.ts            # Aplicação Express (rotas + tratamento de erros)
│       ├── server.ts         # Sobe o servidor local (npm run dev)
│       ├── routes/           # authRoutes, materialRoutes, usuarioRoutes
│       ├── middlewares/      # verificarToken e exigirPapel
│       ├── services/         # regrasPapeis (regras puras) e papeis (acesso ao banco)
│       └── scripts/          # criarAdmin.ts
├── api/index.js              # Entrada da API na Vercel
├── supabase/migrations/      # Estrutura do banco versionada (SQL)
├── tests/                    # Testes automatizados (node --test)
├── docs/                     # Registro das fases do projeto, specs e planos
└── vercel.json               # Configuração de build e rotas da Vercel
```

---

## 🚀 Como rodar localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) **20 ou superior**
- Acesso ao projeto do Supabase da turma (URL e chave `service_role`), que você pede a quem administra o banco

### 1. Clonar e instalar

```bash
git clone https://github.com/endrew2000/Projeto_Josivan.git
cd Projeto_Josivan

npm install                  # dependências do front-end
npm install --prefix backend # dependências do back-end
```

### 2. Configurar o back-end

```bash
cp backend/.env.example backend/.env
```

Abra o `backend/.env` e preencha:

| Variável | O que é |
|---|---|
| `PORT` | **3333**. Não mude, porque o Vite espera o back-end nessa porta. |
| `SUPABASE_URL` | URL do projeto, em Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave `service_role`, no mesmo lugar. **É secreta: nunca coloque no front-end nem no GitHub.** |
| `JWT_SECRET` | Senha longa e aleatória para assinar os logins |

Para gerar um `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> ⚠️ **Não crie um `.env` na raiz com `VITE_API_URL`.** Ele faz a página chamar o back-end direto e quebra o login, principalmente no GitHub Codespaces. O caminho certo é sempre `/api`, pelo Vite.

### 3. Subir o sistema (dois terminais)

```bash
# Terminal 1: back-end
cd backend
npm run dev
# ✅ deve mostrar: 🚀 Servidor Back-end rodando na porta 3333
```

```bash
# Terminal 2: front-end (na raiz do projeto)
npm run dev
```

Acesse **http://localhost:4000**. Para conferir se a API está de pé: http://localhost:4000/api/health deve mostrar `"bancoConectado": true`.

### 4. Criar o primeiro administrador (uma única vez)

Cadastre-se pela tela e depois rode, na pasta `backend`:

```bash
npm run criar-admin -- SUA_MATRICULA
```

Saia e entre de novo. Os menus **Moderação** e **Usuários** vão aparecer. A partir daí, os outros papéis são dados pela tela **Usuários**, sem mexer no banco.

---

## 🧪 Testes

```bash
node --test tests/*.test.cjs
```

| Arquivo | O que verifica |
|---|---|
| `regras-papeis.test.cjs` | Permissões: aluno barrado, professor liberado, quem perde o papel é barrado na hora, ninguém modera o próprio material, admin não remove o próprio acesso |
| `cadastro.test.cjs` | Formulário de cadastro: campos enviados e mensagens de erro |
| `sair.test.cjs` | Botão Sair: apaga a sessão e volta para o início |

Verificação de tipos:

```bash
npx tsc --noEmit                 # front-end
cd backend && npx tsc --noEmit   # back-end
```

---

## 🔌 API

URL base: `/api`. As rotas marcadas com 🔒 exigem o cabeçalho `Authorization: Bearer <token>`, recebido no login.

### Autenticação

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| `POST` | `/auth/register` | Público | Cadastro (`nome`, `email`, `matricula`, `senha`, `cargo`) |
| `POST` | `/auth/login` | Público | Login por `matricula` e `senha`; devolve o token |
| `GET` | `/auth/eu` | 🔒 Logado | Dados do usuário, papéis e pedidos pendentes |

### Materiais

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| `GET` | `/materiais` | Público | Materiais **aprovados** (`?busca=`, `?formato=`) |
| `POST` | `/materiais` | 🔒 Logado | Envia um material (multipart: `arquivo`, `titulo`, `descricao`, `id_turma`) |
| `GET` | `/materiais/meus` | 🔒 Logado | Meus envios, com status e motivo da rejeição |
| `GET` | `/materiais/pendentes` | 🔒 Moderação | Fila de materiais aguardando aprovação |
| `PATCH` | `/materiais/:id/status` | 🔒 Moderação | `{ "status": "APROVADO" }` ou `{ "status": "REJEITADO", "motivo": "..." }` |

### Usuários

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| `GET` | `/usuarios` | 🔒 Admin | Usuários com papéis + pedidos pendentes (`?busca=`) |
| `PATCH` | `/usuarios/solicitacoes/:id` | 🔒 Admin | `{ "decisao": "APROVADA" }` ou `"RECUSADA"` |
| `PUT` | `/usuarios/:id/papeis` | 🔒 Admin | `{ "papeis": ["ALUNO", "PROFESSOR"] }` |

### Outros

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Situação da API e da conexão com o banco |

**Respostas de erro** sempre vêm como `{ "erro": "mensagem" }`: `400` dados inválidos, `401` sem login ou sessão expirada, `403` sem permissão, `404` não encontrado, `409` conflito (por exemplo, material já moderado), `413` arquivo acima de 4 MB.

---

## 🗄️ Banco de dados

A estrutura completa está versionada em [`supabase/migrations/`](supabase/migrations). Os arquivos são numerados e podem ser executados de novo sem estragar nada.

| Tabela | Para quê |
|---|---|
| `usuario` | Pessoas cadastradas (matrícula, nome, e-mail, hash da senha) |
| `papel` / `usuario_papel` | Papéis (ALUNO, PROFESSOR, MODERADOR, ADMINISTRADOR) e quem tem cada um |
| `solicitacao_papel` | Pedidos de papel feitos no cadastro, aguardando o administrador |
| `material` | Materiais enviados, com status `PENDENTE` → `APROVADO` / `REJEITADO` |
| `arquivo` | Caminho do arquivo no Storage |
| `material_turma` / `turma` / `disciplina` / `curso` | Em qual disciplina e período o material se encaixa |
| `moderacao` | Histórico de toda decisão: quem, quando, de/para e motivo |

**Para mudar o banco:** crie um novo arquivo em `supabase/migrations/` com o próximo número, rode-o no **SQL Editor** do Supabase e faça commit do arquivo. Não edite migrations antigas.

---

## ⚙️ CI/CD (GitHub Actions)

O pipeline fica em [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) e aparece na aba **Actions** do GitHub.

```mermaid
flowchart LR
    P[push / Pull Request] --> CI
    subgraph CI [CI: em todo push e PR]
        direction LR
        L[Lint] --> T[Tipos<br/>front + back] --> TS[Testes] --> B[Build<br/>Vite + API]
    end
    CI -->|só na main| CD[CD: deploy<br/>na Vercel]
```

| Etapa | Quando roda | O que faz |
|---|---|---|
| **CI** | Todo push e todo Pull Request | Instala dependências, roda ESLint, verifica os tipos do front e do back, executa os testes, gera o build do Vite e empacota a API |
| **CD** | Push na `main`, só se a CI passar | Publica em produção na Vercel com a Vercel CLI |

Se a CI falhar, o PR fica marcado em ❌ e o deploy **não** acontece.

**Configurar o deploy automático (uma vez).** Em **Settings → Secrets and variables → Actions**, crie:

| Secret | Onde encontrar |
|---|---|
| `VERCEL_TOKEN` | vercel.com → Account Settings → **Tokens** → Create |
| `VERCEL_ORG_ID` | Vercel → Team Settings → **Team ID** |
| `VERCEL_PROJECT_ID` | Vercel → projeto → Settings → **Project ID** |

Sem esses secrets, a etapa de deploy é pulada com um aviso e a CI continua funcionando normalmente.

---

## ☁️ Deploy

O sistema está publicado na **Vercel**: **https://acervo-ads-uninassau.vercel.app**

- A Vercel lê o [`vercel.json`](vercel.json). Ela instala as dependências do front e do back, empacota a API com esbuild, gera o site com o Vite e envia `/api/*` para a função `api/index.js`.
- Cada `git push` na branch publicada gera um deploy novo em uns 30 segundos.
- **Variáveis de ambiente na Vercel** (Settings → Environment Variables): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `JWT_SECRET`. Depois de mudar alguma delas, faça **Redeploy**.
- **Limite de upload: 4 MB por arquivo**, porque a Vercel aceita no máximo 4,5 MB por requisição.

---

## 🤝 Como contribuir

1. Crie uma branch a partir da `main`: `git checkout -b feat/minha-melhoria`
2. Faça as mudanças e rode os testes: `node --test tests/*.test.cjs`
3. Faça commit seguindo o padrão `tipo: descrição`, por exemplo `feat: adiciona filtro por período` ou `fix: corrige upload de PNG`.
4. Envie e abra um **Pull Request** para a `main`, explicando o que mudou e como testar.

> 🔒 **Nunca envie arquivos `.env`** nem chaves do Supabase para o GitHub.

---

<div align="center">

Desenvolvido de forma colaborativa e sem fins lucrativos pela turma de<br/>
**Análise e Desenvolvimento de Sistemas · UNINASSAU · 2026**

</div>
