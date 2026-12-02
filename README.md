# ImobGestão — Plataforma de Locação & Gestão Imobiliária

Plataforma full-stack (React 19 + Vite 8 + Express + TypeScript) para gestão de catálogo de imóveis, contratos digitais, vistorias com laudo técnico ABNT, manutenção predial e controle financeiro de repasses.

## Decisão de Banco de Dados

- **Produção (`DB_BACKEND=postgres`)**: **Cloud SQL for PostgreSQL (Developer Edition)** com Drizzle ORM (`drizzle-orm/node-postgres`) e migrações versionadas em `./drizzle` aplicadas de forma idempotente na inicialização do servidor.
- **Desenvolvimento local e testes (`DB_BACKEND=sqlite`)**: **SQLite (`better-sqlite3`)** sem dependências externas, mantendo paridade completa pelo contrato `AppRepository` / `ImobRepository`.
- O `Pool` do PostgreSQL é inicializado sob demanda **apenas** quando `DB_BACKEND=postgres` (nunca no import de módulos quando `DB_BACKEND=sqlite`).

## Como Habilitar o Cloud SQL no AI Studio

1. No painel/card **Enable database** do AI Studio, selecione seu projeto Google Cloud e região para provisionar a instância Cloud SQL for PostgreSQL (Developer Edition).
2. O ambiente injeta automaticamente `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, além de `SQL_ADMIN_USER` e `SQL_ADMIN_PASSWORD` para DDL/migrações.
3. Defina `DB_BACKEND=postgres` em produção (padrão automático quando `NODE_ENV=production`).
4. As conexões usam pool reduzido (`max: 5`), `connectionTimeoutMillis: 15000` e *retry* limitado com *backoff* exponencial e *jitter* (máximo 3 tentativas) para absorver o despertar do *scale-to-zero*. Enquanto o banco acorda, `GET /api/health` responde `503` com `{ status: "waking" }` sem derrubar o servidor HTTP.

### Limites do Cloud SQL Developer Edition (Starter Tier)

- **Armazenamento máximo**: **1 GB** (por isso, fotos e PDFs são salvos fora do banco, gravando apenas URLs e metadados na tabela `uploads`).
- **Limite de aplicações**: máximo de **2 apps** com Cloud SQL por projeto.
- **Sem backup automático**: a edição Developer não inclui backups automáticos gerenciados — faça exportações manuais regulares com `npm run db:export`.
- **Scale-to-zero**: a instância pausa após período sem conexões e pode levar alguns segundos para responder na primeira requisição.

## Exportação Manual de Backup (`npm run db:export`)

Para gerar uma cópia de segurança em JSON e CSV de todas as tabelas (em `./backups/export-<timestamp>/`):

```bash
npm run db:export
# Opcional: escolher diretório ou formato (json | csv | both)
npx tsx server/scripts/exportDb.ts --format=json --out=./backups/meu-backup
```

## Autenticação Firebase Auth (sem IAM) e Cadastro Local

- Os botões sociais da tela de login disparam `signInWithPopup` (Firebase Client Auth) e enviam o `idToken` para `POST /api/v1/auth/oauth/firebase`.
- O servidor valida o token exclusivamente com `admin.auth().verifyIdToken(idToken)` usando `projectId` de `firebase-applet-config.json` (verificação local por chaves públicas, sem exigir permissões de IAM nem Firestore).
- É exigido `email_verified === true` antes de vincular ou criar conta.
- Novas contas criadas tanto por login social quanto por cadastro local (`POST /api/v1/auth/register`) recebem sempre o papel de menor privilégio (`'Inquilino'`) na tabela `users`. A elevação para `'Proprietário'`, `'Vistoriador'` ou `'Gestor Operacional'` deve ser feita por um administrador via `npm run user:promote`.
- Na camada de dados do cliente (`src/services/api.ts`), respostas `503 DATABASE_WAKING` fazem retry automático com backoff exponencial por até ~30s e exibem o toast `"Reconectando ao banco de dados..."` se a espera ultrapassar 3s.

## Pasta `design/`

A pasta `design/` contém apenas protótipos HTML estáticos originais usados como referência visual e não é incluída no build de produção (`dist/`) nem exposta pelo servidor Express.

## Estrutura de Pastas

- `server.ts` — Ponto de entrada HTTP (porta 3000), inicializando migrações Drizzle, Vite em dev e `dist/` em produção com *graceful shutdown*.
- `server/config/` — Validação de variáveis de ambiente (`env.ts`) e logger estruturado Pino (`logger.ts`).
- `server/lib/firebaseAdmin.ts` — Inicialização única do `firebase-admin` apenas para `verifyIdToken`.
- `server/db/` — Schema PostgreSQL (`pgSchema.ts`), pool lazy (`postgres.ts`), driver SQLite (`sqlite.ts`), migrações (`migrate.ts`) e seed (`seed.ts`).
- `server/repositories/` — Contrato `AppRepository`/`ImobRepository` e implementações `PostgresRepository` (`PostgresImobRepository`) e `SqliteRepository`.
- `server/middleware/` — Segurança (`helmet` CSP, CORS, CSRF, rate limit por IP e por conta), autenticação cookie/Bearer, idempotência e tratamento global de erros.
- `server/services/` — Regras de negócio em centavos inteiros, controle de acesso por dono (IDOR -> 404), autenticação/OAuth e integração opcional Gemini (`@google/genai`).
- `server/controllers/` & `server/routes/v1/` — Controladores HTTP e rotas versionadas em `/api/v1/*`.
- `server/scripts/` — Criação de gestor inicial (`seedAdmin.ts`) e exportação de backup (`exportDb.ts`).
- `drizzle/` — Migrações SQL versionadas para PostgreSQL geradas via `npm run db:generate`.
- `src/` — Aplicação React SPA (interface preservada integralmente) integrada via `src/services/api.ts` e `src/context/AppContext.tsx`.
- `tests/` — Testes unitários e de integração (`vitest` + `supertest`).

## Variáveis de Ambiente (`.env.example`)

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `NODE_ENV` | Não (`development`) | `development`, `production` ou `test` |
| `PORT` | Não (`3000`) | Porta HTTP do servidor |
| `APP_URL` | Produção | Origem permitida para CORS e cookies |
| `SESSION_SECRET` | **Sim em produção** | Segredo HMAC (>= 32 chars) para assinatura de tokens de sessão |
| `SESSION_SECRET_PREVIOUS` | Não | Segredo anterior para rotação sem invalidar sessões ativas |
| `REQUIRE_SESSION_SECRET` | Não (`false`) | Força validação estrita de `SESSION_SECRET` fora de produção |
| `DB_BACKEND` | Não (`sqlite` dev / `postgres` prod) | `postgres` (Cloud SQL) ou `sqlite` (local/testes) |
| `SQLITE_PATH` | Não | Caminho do arquivo SQLite (`./server/data/imobgestao.db`) |
| `SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_SSL` | Quando `DB_BACKEND=postgres` | Credenciais de aplicação injetadas pelo Cloud SQL |
| `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` | Opcional (DDL/Drizzle) | Credenciais administrativas usadas por `drizzle-kit` e migrações |
| `ENABLE_DEMO_SEED` | Não (`false`) | Semeia contas e catálogo demo de `mockData.ts` de forma idempotente (apenas se `true`) |
| `ENABLE_DEMO_LOGIN` | Não (`false`) | Habilita `POST /api/v1/auth/oauth-demo` fora de produção (sempre `404` em prod) |
| `DEMO_GESTOR_PASSWORD` | Se `ENABLE_DEMO_SEED=true` | Senha aplicada às contas demo semeadas |
| `GEMINI_API_KEY` | Opcional | Chave server-side para endpoints `/api/v1/ai/*` |
| `FIREBASE_WEB_API_KEY` | Opcional | Fallback REST caso `firebase-applet-config.json` não esteja presente |

## Scripts Principais

```bash
npm run dev          # Inicia servidor Express + Vite em http://localhost:3000
npm run lint         # Valida tipagem TypeScript (tsc --noEmit)
npm run test         # Executa testes unitários e de integração (Vitest)
npm run db:generate  # Gera migrações PostgreSQL em ./drizzle a partir de server/db/pgSchema.ts
npm run db:migrate   # Executa migrações e seed (se ENABLE_DEMO_SEED=true)
npm run db:export    # Exporta todas as tabelas em JSON e CSV para ./backups/
npm run seed:admin   # Cria/atualiza o primeiro Gestor Operacional em produção
npm run user:promote -- <email> <papel> # Atribui papel (Gestor Operacional | Proprietário | Vistoriador | Inquilino)
npm run build        # Compila o front-end para ./dist
npm run start        # Inicia servidor de produção servindo ./dist
```

### Criando o Primeiro Gestor em Produção

```bash
ADMIN_EMAIL="gestor@suaempresa.com.br" ADMIN_PASSWORD="SenhaForte#2025" ADMIN_NAME="Gestor Matriz" npm run seed:admin
```

### Promovendo Usuários e Atribuindo Papéis via CLI (`user:promote`)

Como novas contas locais e sociais são criadas com o papel mínimo `'Inquilino'`, um administrador pode promover ou alterar o papel de qualquer usuário cadastrado diretamente pelo terminal:

```bash
npm run user:promote -- usuario@empresa.com.br "Gestor Operacional"
npm run user:promote -- proprietario@empresa.com.br Proprietário
npm run user:promote -- perito@empresa.com.br Vistoriador
```

Papéis aceitos: `Gestor Operacional`, `Proprietário`, `Vistoriador` e `Inquilino`.

## Checklist de Deploy em Produção

1. Defina `NODE_ENV=production`, `DB_BACKEND=postgres`, `APP_URL=https://seu-dominio.com` e `SESSION_SECRET` aleatório (`openssl rand -hex 32`).
2. Verifique as variáveis `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD` e `SQL_DB_NAME` (e `SQL_ADMIN_USER`/`SQL_ADMIN_PASSWORD` se presentes) do Cloud SQL.
3. Mantenha `ENABLE_DEMO_SEED=false` e `ENABLE_DEMO_LOGIN=false`.
4. Execute `npm run build` e crie o gestor inicial com `npm run seed:admin`.
5. Inicie com `npm run start` e agende exportações periódicas com `npm run db:export`.
