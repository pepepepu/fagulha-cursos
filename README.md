# fagulha

Plataforma de estudos para organizar conteúdo em **formações, módulos, cursos e aulas** escritas em Markdown. Professores montam e publicam as trilhas; alunos se matriculam, estudam com leitura confortável e acompanham o próprio progresso.

## Funcionalidades

**Para quem estuda**

- Catálogo de formações, módulos e cursos, com filtro por categoria e busca.
- Matrícula e progresso automático: concluir aulas avança o curso, o módulo e a formação.
- Leitor de aulas em Markdown (GFM, realce de código) com tipografia pensada para leitura longa.
- Modos de estudo: modo foco, pomodoro (um palito que queima enquanto o tempo corre), exportar a aula em `.md` e imprimir.
- Tema claro e escuro, layout responsivo e animações que respeitam `prefers-reduced-motion`.

**Para quem ensina**

- Painel do professor com formações, módulos, cursos, categorias e usuários.
- Editor de aulas em Markdown, com importação de arquivo `.md` e pré-visualização.
- Ordenação de conteúdo, categorias com ícone e cor, e definição de papéis (aluno ou professor).

## Stack

| Camada    | Tecnologias |
| --------- | ----------- |
| Front-end | React 19, TypeScript, Vite 7, React Router 7, GSAP, Motion, Phosphor Icons, react-markdown |
| Back-end  | Node.js 22, Fastify 5, Prisma 7, Zod, JWT, Argon2 |
| Banco     | PostgreSQL no Neon (`@prisma/adapter-neon`) |
| Deploy    | Vercel (front) e Render (API) |

Monorepo com npm workspaces:

```
.
├── backend/     API Fastify + Prisma (rotas em src/modules, schema em prisma/)
├── frontend/    SPA React + Vite (páginas em src/pages, design system em src/styles)
└── vercel.json  build e cabeçalhos de segurança do front
```

## Rodando localmente

Requer **Node.js 22.12+** e um banco Postgres (o projeto usa o Neon).

```bash
# 1. Instalar dependências (gera o Prisma Client via postinstall)
npm install

# 2. Criar backend/.env e frontend/.env (veja as variáveis abaixo)

# 3. Criar as tabelas e popular com categorias de exemplo
npm run prisma:migrate -- --name init
npm run prisma:seed

# 4. Subir API e front juntos
npm run dev
```

- API: http://localhost:3333 (saúde em `/health` e `/health/db`)
- Front: http://localhost:5173

Para tornar uma conta professora: `npm run user:role -- email@exemplo.com TEACHER`.

### Variáveis de ambiente

`backend/.env`

| Variável                | Obrigatória | Descrição |
| ----------------------- | ----------- | --------- |
| `DATABASE_URL`          | sim | Conexão **pooled** do Neon (host com `-pooler`), usada em runtime |
| `DATABASE_URL_UNPOOLED` | sim | Conexão **direta**, usada pelo Prisma CLI (migrate, studio, seed) |
| `JWT_SECRET`            | sim | Segredo do JWT, com pelo menos 32 caracteres |
| `JWT_EXPIRES_IN`        | não | Validade do token (padrão `7d`) |
| `CORS_ORIGIN`           | não | Origens permitidas, separadas por vírgula (padrão `http://localhost:5173`) |
| `PORT` / `HOST`         | não | Padrão `3333` / `0.0.0.0` |
| `SEED_TEACHER_EMAIL`, `SEED_TEACHER_PASSWORD`, `SEED_TEACHER_NAME` | não | Se definidas, o seed cria um professor |

`frontend/.env`

| Variável       | Descrição |
| -------------- | --------- |
| `VITE_API_URL` | URL da API (padrão `http://localhost:3333`; obrigatória no build de produção) |

## Scripts

| Onde     | Script                               | O que faz |
| -------- | ------------------------------------ | --------- |
| raiz     | `npm run dev`                        | back e front juntos |
| raiz     | `npm run build`                      | build dos dois |
| raiz     | `npm run typecheck`                  | checagem de tipos dos dois |
| backend  | `npm run dev`                        | servidor com hot reload (tsx watch) |
| backend  | `npm run build` / `npm start`        | gera o client e empacota em `dist/` / roda o build |
| backend  | `npm run prisma:migrate`             | cria e aplica migration (dev) |
| backend  | `npm run prisma:deploy`              | aplica migrations pendentes (produção) |
| backend  | `npm run prisma:studio`              | interface visual do banco |
| backend  | `npm run prisma:seed`                | categorias (+ professor do `.env`, se definido) |
| backend  | `npm run user:role -- email TEACHER` | define o papel de uma conta |
| backend  | `npm test`                           | testes do motor de progresso (Vitest) |
| frontend | `npm run dev` / `build` / `preview`  | Vite |

Rode um script de workspace a partir da raiz com `-w`, por exemplo `npm run prisma:studio -w backend`.

## Deploy

### Front-end na Vercel

O `vercel.json` da raiz já configura o monorepo:

- **Root Directory:** a raiz do repositório.
- Instala só o workspace do front e publica `frontend/dist`.
- **Variável obrigatória:** `VITE_API_URL` com a URL da API.
- Inclui cabeçalhos de segurança (CSP, HSTS, nosniff, bloqueio de iframe) e cache longo para `/assets`.
- No back-end, adicione a URL da Vercel em `CORS_ORIGIN`.

A CSP libera `connect-src https:`. Para restringir, troque por `connect-src 'self' https://SUA-API.onrender.com`.

### Back-end no Render (Web Service)

- **Root directory:** `backend`
- **Build command:** `npm install --include=dev && npm run prisma:deploy && npm run build`
  (`--include=dev` porque, com `NODE_ENV=production`, o npm pularia o Prisma CLI e o tsup)
- **Start command:** `npm start`
- **Health check path:** `/health`
- **Variáveis:** as da tabela acima, com `NODE_ENV=production` e `CORS_ORIGIN` apontando para o front publicado.

## Créditos

- Fontes: [Switzer](https://www.fontshare.com/fonts/switzer) (Fontshare, FFL), [Literata](https://github.com/googlefonts/literata) (OFL), Atkinson Hyperlegible e Instrument Sans no leitor.
- Componentes visuais adaptados de [React Bits](https://reactbits.dev): Grainient, GradualBlur, BranchedMenu, JellyRadio e WarmTooltip.
