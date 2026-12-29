# AGENTS.md

## Objetivo deste arquivo

Este documento orienta agentes que trabalhem neste repositório. Leia-o antes de alterar código e preserve os padrões, contratos e limites descritos abaixo.

## Visão geral

API REST de blog escrita em TypeScript para Node.js. O projeto oferece cadastro/login por token de sessão e CRUD de posts com autorização por autor.

- Runtime: Node.js, TypeScript e ES Modules (`"type": "module"`).
- HTTP: Express 5.
- Banco: PostgreSQL 17.
- ORM/migrations: Drizzle ORM + Drizzle Kit.
- Validação: Zod 4.
- Senhas: bcrypt.
- Testes: Vitest + Supertest.
- Infra local: Docker Compose.

## Setup e comandos

Instale as dependencias:

```powershell
npm install
```

Crie o arquivo de ambiente a partir do exemplo:

```powershell
Copy-Item .env.example .env
```

Suba os bancos PostgreSQL:

```powershell
npm run db:up
```

Executar em desenvolvimento:

```powershell
npm run dev
```

Compilar:

```powershell
npm run build
```

Executar o build compilado:

```powershell
npm start
```

Testes:

```powershell
npm test
npm run test:watch
```

Migrations:

```powershell
npm run db:generate
npm run db:migrate
npm run db:studio
```

Para parar os bancos:

```powershell
npm run db:down
```

Observações sobre scripts no Windows:

- `package.json` usa `NODE_ENV=test vitest run`, sintaxe Unix no prefixo de ambiente.
- Se essa sintaxe falhar no PowerShell ou no cmd, execute os testes com `npx vitest run` com `NODE_ENV=test` configurado no ambiente ou adapte os scripts para uma ferramenta multiplataforma.
- Não altere o ambiente dos testes sem necessidade: Vitest configura `NODE_ENV=test` e usa `DATABASE_URL_TEST`.

## Ambientes e portas

Exemplo em `.env.example`:

```text
PORT=3000
DATABASE_URL=postgresql://blog:blog@localhost:6000/blog
DATABASE_URL_TEST=postgresql://blog:blog@localhost:6001/blog_test
```

Docker Compose:

- Banco da aplicação: PostgreSQL na porta `6000`, banco `blog`, usuario/senha `blog/blog`.
- Banco de testes: PostgreSQL na porta `6001`, banco `blog_test`, usuario/senha `blog/blog`.
- Os volumes `pgdata` e `pgdata_test` sao separados.

Em `src/db/index.ts`, o banco escolhido depende de `NODE_ENV === 'test'`:

- Teste usa `DATABASE_URL_TEST`.
- Outros ambientes usam `DATABASE_URL`.
- Ausencia da URL correspondente causa erro na inicializacao.

## Estrutura

```text
src/
  app.ts                 montagem do Express e middleware global
  server.ts              entrada da aplicacao e listener HTTP
  routes/                declaracao de endpoints
  controllers/           HTTP, validacao de entrada e resposta
  schemas/               schemas Zod de body, params e query
  use-cases/             regras de negocio
  repositories/          contratos de repositorio e implementacao Drizzle
  dtos/                  formatos de resposta da API
  db/                    pool, instancia Drizzle e schema
  middlewares/           autenticacao e tratamento de erros
  errors/                tipo AppError
  types/                 tipos Express e usuario autenticado
  utils/                 validacao e geracao de token
tests/
  auth/                  testes de cadastro e login
  posts/                 testes de posts
  health/                teste de health check
  helpers/database.ts    limpeza e encerramento do banco
docs/
  project-prd.md         requisitos do produto
  api.md                 contrato HTTP detalhado
drizzle/
  migrations geradas pelo Drizzle Kit
docker-compose.yml       bancos local e de teste
```

## Arquitetura

O fluxo normal deve seguir:

```text
Route -> Controller -> Use Case -> Repository -> Drizzle/PostgreSQL
                  |
                Zod
```

Responsabilidades:

- Routes apenas conectam metodos/paths aos controllers e middlewares.
- Controllers transformam `req` em input validado, executam use cases e montam `res`.
- Schemas Zod validam `body`, `params` e `query`; use `src/utils/validate.ts`.
- Use cases contem regras de negocio e nao conhecem Express.
- Repositories abstraem acesso a dados. Controllers nao acessam o banco diretamente.
- DTOs controlam a forma das respostas e impedem vazamento de senha/token do usuario indevido.
- `AppError` representa erros HTTP esperados.
- `error-handler.ts` converte Zod e AppError no envelope padrao e erros desconhecidos em 500.

Ao adicionar um endpoint, preserve esta separacao. Nao coloque consultas Drizzle em controllers.

## Modelo de dados

### users

- `id`: serial, chave primaria.
- `name`: varchar(100), obrigatorio.
- `email`: varchar(255), obrigatorio e unico.
- `password`: text, deve guardar apenas hash bcrypt.
- `token`: text, token da sessao atual; pode ser nulo.

### posts

- `id`: serial, chave primaria.
- `title`: varchar(200), obrigatorio.
- `content`: text, obrigatorio.
- `createdAt`: timestamp com timezone, preenchido por `now()`.
- `authorId`: inteiro obrigatorio com foreign key para `users.id`.

Relacionamento: um usuario possui muitos posts; um post pertence a um usuario.

## Contratos HTTP

Endpoints implementados:

| Metodo | Path | Autenticacao |
|---|---|---|
| GET | `/health` | Nao |
| POST | `/api/auth/register` | Nao |
| POST | `/api/auth/login` | Nao |
| GET | `/api/posts` | Nao |
| GET | `/api/posts/:id` | Nao |
| POST | `/api/posts` | Bearer token |
| PUT | `/api/posts/:id` | Bearer token |
| DELETE | `/api/posts/:id` | Bearer token |

Consulte `docs/api.md` para request/response completo e casos de erro. `docs/project-prd.md` define o escopo funcional.

### Health

- `GET /health` retorna `{ "status": "ok" }` com 200.

### Auth

- Cadastro cria hash bcrypt, gera token de 32 bytes em hexadecimal e persiste o token no usuario.
- Login valida senha, gera novo token e substitui o token persistido.
- Email sempre deve ser normalizado para lowercase pelo schema Zod.
- E-mail duplicado retorna `409 CONFLICT`.
- Credenciais incorretas retornam uma mesma mensagem generica de `401 UNAUTHORIZED`.

### Posts

- Listagem publica, decrescente por `createdAt`, com limite fixo de 10 e query `page` minima 1.
- Consulta publica inclui autor, mas nao o email.
- Criacao atribui o autor a partir de `req.user`, preenchido pelo middleware de autenticacao.
- Atualizacao e exclusao verificam propriedade no use case.
- POST protege o autor por token.
- PUT suporta update parcial, mas exige ao menos `title` ou `content`; campos extras sao rejeitados.
- DELETE e hard delete e retorna 204 sem body.

### Autenticacao

Rotas protegidas usam:

```http
Authorization: Bearer <token>
```

`requireAuth` busca o usuario pelo token persistido em `users.token`. Token ausente, malformado ou inexistente gera `401 UNAUTHORIZED`. A requisicao autenticada recebe `req.user` com `id`, `name` e `email`.

Nao existe logout ou invalidacao avancada. O login substitui o token anterior no banco.

## Validacao e respostas

Os schemas devem preservar:

- Nome entre 1 e 100 caracteres, com trim.
- Email valido e lowercase.
- Senha com minimo de 6 caracteres.
- Titulo entre 1 e 200 caracteres, com trim.
- Conteudo nao vazio, com trim.
- ID positivo e inteiro.
- Pagina inteira maior ou igual a 1.

Formato padrao de erro:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Descricao legivel",
    "details": []
  }
}
```

Codigos atuais:

- `VALIDATION_ERROR`: 400.
- `UNAUTHORIZED`: 401.
- `FORBIDDEN`: 403.
- `NOT_FOUND`: 404.
- `CONFLICT`: 409.
- `INTERNAL_ERROR`: 500.

Detalhes Zod devem usar `path` e `message`.

## Testes

Os testes sao integrados com banco PostgreSQL real de teste, nao com mocks de banco.

- Vitest encontra somente `tests/**/*.spec.ts`.
- `fileParallelism` esta desativado.
- Antes de cada teste relevante, `cleanDatabase()` remove posts e usuarios.
- Depois do ultimo teste de um arquivo, `closeDatabase()` encerra o pool.
- Use `createApp()` para testar HTTP sem iniciar o listener.
- Use Supertest para realizar requests.

Ao adicionar funcionalidade:

1. Comece por testes que falhem no comportamento novo.
2. Teste status, envelope JSON e efeitos no banco quando aplicavel.
3. Mantenha os casos existentes de validacao, autenticacao e ownership.
4. Execute o menor conjunto relevante e depois a suite completa.

Exemplo de execucao de arquivo:

```powershell
npx vitest run tests/auth/register.spec.ts
```

Exemplo com todos os testes:

```powershell
npx vitest run
```

Os testes exigem os dois bancos Docker ativos. O banco de teste deve estar limpo/migrado antes da suite.

## Drizzle

- Schema principal: `src/db/schema.ts`.
- Configuracao: `drizzle.config.ts`.
- Geracao de migrations: `npm run db:generate`.
- Aplicacao da migration: `npm run db:migrate`.
- Nao edite migration gerada manualmente sem necessidade clara.
- Depois de alterar o schema, gere migration e revise o SQL gerado.

## Convencoes de implementacao

- TypeScript strict; mantenha tipos corretos e evite `any`.
- Imports locais usam extensao `.js` em projetos ESM, como nos arquivos atuais.
- Prefira as classes/interfaces existentes de repository para manter testabilidade e desacoplamento.
- Mantenha DTOs separados de records/repositorios.
- Use `AppError` para respostas HTTP esperadas.
- Passe objetos por use case com tipos locais claros.
- Preserve o envio de password e email apenas onde a regra exige; respostas publicas nao devem vazar senha ou email de autor.
- `createdAt` deve ser convertido para ISO 8601 nos DTOs.
- No update, nao altere `createdAt`.
- A ordem da listagem deve continuar sendo cronologica inversa.
- Hard delete, nao soft delete.

## Fora de escopo atual

Nao implemente sem nova decisao ou requisito:

- Perfil do usuario.
- Troca de senha.
- Logout ou revogacao explicita.
- Refresh tokens.
- Papeis/admin.
- Soft delete.
- Status de publicacao, rascunhos ou slug.
- Upload de midia.
- Comentarios, likes ou tags.
