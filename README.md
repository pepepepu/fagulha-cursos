# Fagulha

Plataforma de estudos que organiza o conteúdo em **formações, módulos, cursos e aulas** escritas em Markdown com LaTeX. Professores montam e publicam as trilhas. Alunos se matriculam, estudam na ordem, praticam com flashcards e questionários e acompanham o próprio progresso.

## Visão geral

**Aluno**

- **Início:** retomada de onde parou, matrículas, cursos em andamento e concluídos.
- **Catálogo:** formações, módulos e cursos, com filtro de matriculados, categorias, busca e agrupamento, além da busca global.
- **Aulas:** Markdown (GFM), fórmulas em KaTeX, realce de código e vídeos do YouTube, com exportação em `.md` e impressão.
- **Foco:** Pomodoro flutuante e Modo Foco.
- **Cadernos:** editor visual (Tiptap) com fórmulas, salvamento automático e exportação em `.md`.
- **Flashcards:** repetição espaçada, com sessões de cards pendentes, difíceis ou todos.
- **Questionários:** correção no servidor, histórico de tentativas e explicação de cada questão.

**Professor**

- **Conteúdo:** criação, ordenação, publicação, arquivamento e exclusão de formações, módulos, cursos e aulas.
- **Editor de aulas:** Markdown com pré-visualização lado a lado e importação de um ou vários arquivos `.md`.
- **Prática:** flashcards e questionários por curso, com criação manual ou importação em lote.
- **Organização:** categorias com ícone e cor, e papéis dos usuários.

## Stack e arquitetura

| Camada    | Tecnologias |
| --------- | ----------- |
| Front-end | React 19, TypeScript, Vite 7, React Router 7 (rotas com `#`), Tiptap 3, KaTeX, GSAP, Motion, Phosphor Icons, CSS com tokens |
| Back-end  | Node.js 22.12+, Fastify 5, Prisma 7, Zod 4, JWT, Argon2 |
| Banco     | PostgreSQL no Neon (`@prisma/adapter-neon`) |
| Testes    | Vitest. A API roda contra um Postgres em memória (PGlite) com as migrações reais |
| Deploy    | Vercel (front-end) e Render (API) |

Na API, cada módulo separa as responsabilidades:

- `*.routes.ts`, `*.admin.ts` e `*.learn.ts` recebem a requisição e validam com Zod.
- `*.engine.ts` guarda regras puras, sem banco: progresso, repetição espaçada e correção.
- `*.service.ts`, `*.repository.ts`, `*.store.ts` e `*.queries.ts` concentram as consultas compartilhadas do Prisma. CRUDs simples, como cadernos e usuários, consultam direto na rota.
- `plugins/error-handler.ts` converte erros do Zod, do Prisma e da aplicação em respostas `{ error, message, issues? }`.

| Prefixo      | Acesso      | Conteúdo |
| ------------ | ----------- | -------- |
| `/auth`      | público     | cadastro, login e `GET /auth/me` (autenticado) |
| `/catalog`   | autenticado | itens publicados e situação de matrícula |
| `/learn`     | autenticado | início, trilhas, aulas, matrículas, flashcards e questionários |
| `/notebooks` | autenticado | cadernos e anotações de quem está logado |
| `/admin`     | professor   | conteúdo, categorias, flashcards e questionários |
| `/users`     | professor   | usuários e papéis |
| `/health`    | público     | situação da API. `/health/db` testa o banco |

## Estrutura de diretórios

```
.
├── backend/
│   ├── prisma/           schema, migrações e seed
│   ├── scripts/          set-role.ts (papel de um usuário)
│   └── src/
│       ├── lib/          erros, Prisma, schemas e sanitização
│       ├── modules/      admin, auth, catalog, content, flashcards, health,
│       │                 notebooks, progress, quizzes, users
│       ├── plugins/      autenticação e tratamento de erros
│       └── tests/        regras, rotas e ambiente
├── frontend/
│   ├── public/           fontes, ícones e manifesto
│   └── src/
│       ├── api/          cliente HTTP e tipos de cada recurso
│       ├── auth/         sessão, proteção de rotas e redirecionamento
│       ├── components/   interface compartilhada, com learn/, notebook/, popover/ e teacher/
│       ├── hooks/        consultas, ações, reordenação e aviso de saída
│       ├── layout/       navegação, Pomodoro e Modo Foco
│       ├── lib/          funções puras: autosave, importação, formatação, cache
│       ├── pages/        telas
│       ├── styles/       tokens.css e estilos por área
│       └── tests/
└── vercel.json           build e cabeçalhos do front-end
```

## Como rodar localmente

Pré-requisitos: **Node.js 22.12 ou mais novo** e um banco PostgreSQL no [Neon](https://neon.tech).

1. Instale as dependências. O Prisma Client é gerado no `postinstall`.

   ```bash
   npm install
   ```

2. Crie os arquivos de ambiente e preencha as conexões do banco e o `JWT_SECRET`.

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

3. Crie as tabelas e as categorias iniciais.

   ```bash
   npm run prisma:migrate
   npm run prisma:seed
   ```

4. Suba a API e o front-end juntos.

   ```bash
   npm run dev
   ```

O front-end fica em http://localhost:5173 e a API em http://localhost:3333. Toda conta nova é de aluno. Para tornar uma conta professora:

```bash
npm run user:role -- pessoa@exemplo.com TEACHER
```

Para conferir o build de produção, use `npm run build`, depois `npm start -w backend` com as variáveis já definidas no ambiente e `npm run preview -w frontend`.

### Variáveis de ambiente

| Arquivo         | Variável                | Obrigatória | Descrição |
| --------------- | ----------------------- | ----------- | --------- |
| `backend/.env`  | `DATABASE_URL`          | sim | conexão **pooled** do Neon (host com `-pooler`), usada pela API |
| `backend/.env`  | `DATABASE_URL_UNPOOLED` | para o Prisma | conexão **direta**, usada em migrações, seed, studio e `user:role` |
| `backend/.env`  | `JWT_SECRET`            | sim | pelo menos 32 caracteres |
| `backend/.env`  | `JWT_EXPIRES_IN`        | não | validade do token. Padrão `7d` |
| `backend/.env`  | `CORS_ORIGIN`           | não | origens permitidas, separadas por vírgula. Padrão `http://localhost:5173` |
| `backend/.env`  | `NODE_ENV`, `PORT`, `HOST` | não | padrões `development`, `3333` e `0.0.0.0` |
| `backend/.env`  | `SEED_TEACHER_NAME`, `SEED_TEACHER_EMAIL`, `SEED_TEACHER_PASSWORD` | não | com e-mail e senha definidos, o seed cria um professor |
| `frontend/.env` | `VITE_API_URL`          | em produção | endereço da API, lido no build. Padrão `http://localhost:3333` |

A API confere as variáveis ao iniciar e encerra com uma mensagem clara se alguma for inválida.

## Scripts disponíveis

| Na raiz | O que faz |
| ------- | --------- |
| `npm run dev` | API e front-end juntos (`dev:backend` e `dev:frontend` separam) |
| `npm run build` | build dos dois |
| `npm run typecheck` | tipos dos dois |
| `npm test` | testes dos dois, sem precisar de banco |
| `npm run prisma:generate` | gera o Prisma Client |
| `npm run prisma:migrate -- --name nome` | cria e aplica uma migração em desenvolvimento |
| `npm run prisma:studio` | interface visual do banco |
| `npm run prisma:seed` | categorias iniciais e professor opcional |
| `npm run user:role -- email PAPEL` | define `TEACHER` ou `STUDENT` |

Só no backend, com `-w backend`: `npm start` roda o build, `npm run prisma:deploy` aplica migrações pendentes sem criar novas e `npm run prisma:reset` **apaga o banco** e recria tudo. Só no front-end, com `-w frontend`: `npm run preview` serve o build.

## Regras de negócio e status

**Papéis.** `STUDENT` estuda e `TEACHER` administra. A API confere o papel no banco a cada chamada de professor, então a mudança vale na hora.

**Login.** Oito senhas erradas em 15 minutos bloqueiam novas tentativas daquela conta naquele endereço, com resposta `429`. Também há um limite de 40 erros por conta e de 40 por endereço no mesmo período, e de 50 cadastros por hora por endereço. A contagem fica na memória da API: zera ao reiniciar e não é compartilhada entre instâncias. O endereço vem de `CF-Connecting-IP`, enviado pelo Render, ou da conexão direta.

**Ciclo de vida.**

| Status    | Aluno vê | Observação |
| --------- | -------- | ---------- |
| Rascunho  | não | estado inicial de formações, módulos, cursos e questionários |
| Publicado | sim | um curso precisa de aula ativa e um questionário precisa de questão |
| Arquivado | não | nada é apagado, e restaurar devolve o progresso |

- Aulas não têm rascunho: ficam ativas ou arquivadas. Flashcards seguem o curso.
- O que está oculto sai do catálogo, da busca, do Início e das contagens.
- Excluir é definitivo e apaga o progresso, as revisões ou as tentativas ligadas ao item. Prefira arquivar.

**Matrícula.** Matricular-se numa formação ou módulo inclui os cursos de dentro. Cancelar mantém o progresso salvo.

**Desbloqueio.** Dentro de um módulo, cada curso libera quando os anteriores são concluídos. Um curso já iniciado continua acessível mesmo que a ordem mude. Um curso que não está em nenhum módulo é liberado com a matrícula.

**Conclusão de um curso.** Exige todas as aulas ativas concluídas e a nota mínima em cada questionário **obrigatório e publicado**. Questionários opcionais ou em rascunho não contam. A conclusão é calculada na hora: uma aula ou um questionário obrigatório novo reabre o curso.

**Questionários.** A resposta certa só sai do servidor depois do envio. Vale a melhor situação: uma tentativa aprovada continua valendo. Se o professor mudar o questionário durante uma tentativa, a API responde `409 QUIZ_CHANGED` e a tela carrega a versão nova.

**Flashcards.** O agendamento segue a ideia do SM-2: “Revisar de novo” volta em um minuto, e as demais respostas aumentam o intervalo até o limite de 365 dias. Acertar antes da data não adianta o agendamento. O card conta como dominado a partir de 21 dias de intervalo.

**Cadernos.** Cada salvamento informa a versão em que se baseou. Se a anotação mudou em outra aba ou aparelho, a API responde `409 NOTE_CHANGED` e a tela pergunta qual versão manter. Ao voltar para uma aba sem nada por salvar, a versão mais nova é carregada.

## Formatos de importação em lote

`aula` é opcional em flashcards e questionários. Aceita o número da aula no curso ou o título. Dentro de JSON, escreva cada barra do LaTeX duas vezes (`\\frac`).

**Aulas (`.md`).** Um arquivo por aula, com até 1 MB. O título vem do `title` no início do arquivo, do primeiro `#` ou do nome do arquivo, nessa ordem.

```markdown
---
title: Limites
---

O limite descreve o valor de que $f(x)$ se aproxima.

$$
\lim_{x \to 0} \frac{\sin x}{x} = 1
$$
```

**Flashcards (`.md`).** Cada `##` começa um card, e o texto abaixo é o verso.

```markdown
## O que é um limite?
O valor de que $f(x)$ se aproxima quando $x \to a$.
aula: 1
```

**Flashcards (JSON).** Uma lista ou `{ "cards": [...] }`, com até 500 cards por vez.

```json
[{ "frente": "Derivada de $\\sin x$", "verso": "$\\cos x$", "aula": 2 }]
```

**Questionários (JSON).** Um objeto, uma lista ou `{ "questionarios": [...] }`, com até 50 por vez. Em múltipla escolha, `correta` é a posição da alternativa **a partir de zero**. Sem indicação, o questionário entra como obrigatório, com nota mínima 70 e em rascunho.

```json
[
  {
    "titulo": "Revisão de limites",
    "obrigatorio": true,
    "notaMinima": 70,
    "embaralhar": false,
    "publicado": false,
    "aula": 1,
    "questoes": [
      {
        "tipo": "multipla",
        "enunciado": "Quanto vale $\\lim_{x \\to 0} \\frac{\\sin x}{x}$?",
        "alternativas": ["$0$", "$1$", "$\\infty$"],
        "correta": 1,
        "explicacao": "É o limite fundamental trigonométrico."
      },
      {
        "tipo": "vf",
        "enunciado": "Toda função contínua é derivável.",
        "resposta": false
      }
    ]
  }
]
```

## Deploy e manutenção

**Front-end na Vercel.** O `vercel.json` já define instalação, build, saída, cache e cabeçalhos de segurança.

1. Use a raiz do repositório como *Root Directory*.
2. Defina `VITE_API_URL` com o endereço da API.
3. Publique e adicione o endereço gerado ao `CORS_ORIGIN` da API.

**API no Render (Web Service).** A configuração fica no painel do serviço:

| Campo | Valor |
| ----- | ----- |
| Root directory | `backend` |
| Build command | `npm install --include=dev && npm run prisma:deploy && npm run build` |
| Start command | `npm start` |
| Health check path | `/health` |
| Variáveis | as de `backend/.env.example`, com `NODE_ENV=production` |

O `--include=dev` é necessário porque o Prisma CLI e o tsup são dependências de desenvolvimento. O build acima aplica as migrações pendentes no banco.

**Checklist de migrações no Neon**

1. Altere `schema.prisma` e crie a migração com `npm run prisma:migrate -- --name nome` num banco ou branch de desenvolvimento.
2. Leia o SQL gerado, principalmente se remover ou renomear colunas.
3. Rode `npm test`, que aplica todas as migrações num banco limpo.
4. Crie um branch do Neon como cópia de segurança antes de mudar a produção.
5. Aplique com `npm run prisma:deploy -w backend`, ou deixe o build do Render aplicar.
6. Nunca edite uma migração já aplicada, nem seus comentários: o Prisma confere o arquivo inteiro.

**Convenções**

- Regras de negócio ficam em `*.engine.ts`, com teste. A interface não recalcula conclusão nem acesso.
- Consultas de aluno usam os filtros de `modules/content/content.queries.ts`, que escondem rascunhos e arquivados.
- Dados pessoais são sempre filtrados por `request.user.sub`.
- No front-end, use `useQuery` para ler, `useAction` para gravar e `useLeaveGuard` em formulários longos. Ele cobre links, o botão voltar e o fechamento da aba.
- Cores e raios vêm de `styles/tokens.css`, com valores para os temas claro e escuro.
- O código não leva comentários. Prefira nomes claros e testes.
- Antes de publicar, rode `npm run typecheck`, `npm test` e `npm run build`.

## Créditos

- Fontes: [Switzer](https://www.fontshare.com/fonts/switzer) (FFL) e [Literata](https://github.com/googlefonts/literata) (OFL), servidas pelo projeto. Atkinson Hyperlegible Next, Instrument Sans e JetBrains Mono vêm do Google Fonts.
- Componentes adaptados de [React Bits](https://reactbits.dev): Grainient, GradualBlur, BranchedMenu, JellyRadio e WarmTooltip.
