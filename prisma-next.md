# Welcome to Prisma Next!

Prisma Next lets you query your database in simple, easy-to-read TypeScript. Define what your data looks like, and Prisma Next gives you a fully typed client — with autocomplete for every table, column, and relation.

This project is set up for PostgreSQL. Prisma Next also supports other databases.

## Requirements

- **PostgreSQL 14 or newer.** Older servers are not supported. Run `SELECT version()` against your server to verify.
- The CLI never connects to your database without explicit consent. Pass `--probe-db` to `prisma-next init` if you want `init` to verify the server version itself.

## Your data contract

Your data contract is the heart of your application. It lives at [`src/prisma/contract.prisma`](src/prisma/contract.prisma) and describes your models:

```prisma
model Recipe {
  id          String   @id
  title       String
  summary     String?
  servings    Int      @default(2)
  userId      String
  createdAt   DateTime @default(now())
  updatedAt   temporal.updatedAt()
}
```

Every model you define in your contract can be queried from your app. Your editor will autocomplete the query methods and show you what type each model field is:

```typescript
import { db } from './src/prisma/db';

const recipes = await db.orm.public.Recipe
  .where((r) => r.userId.eq('demo-user'))
  .orderBy((r) => r.title.asc())
  .all();

// Your editor will show each recipe row with typed fields from the contract.
```

Your contract has two companion files in the same directory:

- **`contract.json`** — this tells your application what models exist, just like `package-lock.json` tells your package manager what dependencies your project has
- **`contract.d.ts`** — this powers autocomplete and type checking in your editor

Commit both files to git. When you change your contract, run `bun prisma-next contract emit` to update them.

If you use a framework like Next.js or Vite, the Prisma Next plugin will do this for you automatically.

## Configuration

[`prisma-next.config.ts`](prisma-next.config.ts) tells the CLI where your contract lives and how to connect to your database. It loads environment variables from `.env` automatically:

```typescript
import 'dotenv/config';
import { defineConfig } from '@prisma-next/postgres/config';

export default defineConfig({
  contract: './src/prisma/contract.prisma',
  db: {
    connection: process.env['DATABASE_URL']!,
  },
});
```

Notice the `DATABASE_URL` above? It's defined in your [`.env`](./.env) file:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
```

You can customize how your environment variables are loaded by changing or removing the `import 'dotenv/config'` line.

## Quick reference

### Commands

```bash
bun prisma-next contract emit       # Update contract.json and contract.d.ts
bun prisma-next db init             # Create tables in the database
bun prisma-next migration status    # Show migration status
```

### Files

| File | Purpose |
|---|---|
| [`src/prisma/contract.prisma`](src/prisma/contract.prisma) | Your data contract — define your models here |
| [`prisma-next.config.ts`](prisma-next.config.ts) | CLI configuration |
| [`src/prisma/db.ts`](src/prisma/db.ts) | Database client — `import { db } from './src/prisma/db'` |
| `src/prisma/contract.json` | Compiled contract (generated) |
| `src/prisma/contract.d.ts` | Contract types (generated) |

### Workflow

1. Edit [`src/prisma/contract.prisma`](src/prisma/contract.prisma) to add or change models.
2. Run `bun prisma-next contract emit` to regenerate the contract.
3. Query your models — your IDE will autocomplete everything.

## Package manager (this repository)

This project uses **Bun only**. Map upstream Prisma docs and `.agents/skills/prisma-next-*` examples as follows:

| Upstream example | Use in this repo |
|------------------|------------|
| `npm install` / `npx` | `bun install` / `bunx` |
| `pnpm install` / `pnpm dlx` / `pnpm prisma-next …` | `bun install` / `bunx` / `bun prisma-next …` |
| `yarn` | `bun` |

Do not add `package-lock.json`, `pnpm-lock.yaml`, or `yarn.lock` to this repo.
