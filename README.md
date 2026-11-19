# Schlemmbot

Schlemmbot is a personal cooking companion for practical, planetary-health-diet-friendly meals.

## Local Setup

Requirements: [Bun](https://bun.sh/) and Docker with Docker Compose.

```bash
bun install
cp .env.example .env
mkdir -p .envs
cp .envs/.postgres.dev.example .envs/.postgres.dev
bun run db:docker
bun run db:migrate
bun run db:seed:ingredients
bun run db:seed
bun run dev
```

Open http://localhost:5173 and sign in with the seeded demo account:

```txt
Email:    demo@schlemmbot.test
Password: demopassword123
```

You can also register your own account at `/register`.

## Everyday Development

Start the database after a reboot, then run the app:

```bash
bun run db:docker
bun run dev
```

Run `bun run db:migrate` after pulling changes that add a migration. The command is safe when the
database is already current.

To discard all local data and recreate the database with the demo content:

```bash
bun run db:reset
```

## Useful Commands

| Command | Purpose |
| --- | --- |
| `bun run check` | Type-check the app |
| `bun run build` | Build the production app |
| `bun run db:verify` | Check the database against the emitted contract |
| `bun run db:seed` | Seed the demo account and recipes |
| `bun run db:seed:ingredients` | Seed the ingredient reference data |

For agent/worktree development with Prisma Dev (`bun run db:agent`), see [AGENTS.md](./AGENTS.md).
