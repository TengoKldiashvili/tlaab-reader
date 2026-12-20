# TLAAB Reader

A text-first article feed with a vertical reading experience and a separate author studio.

## Explore the implementation

[Feed components](src/components) handle the reading interface. [The data layer](src/lib/feed-data.ts) supplies articles. The [studio](src/app/studio) supports publishing workflows, while [schema.sql](schema.sql) defines authors, articles and votes.

## Run locally

Use Node.js 22 and an empty PostgreSQL database.

```sh
npm ci
cp .env.example .env.local
```

Set `DATABASE_URL` and a random `SESSION_SECRET` of at least 32 characters. To create an editor, provide the three admin fields in the local file.

```sh
npm run schema
npm run seed
npm run dev
```

Run `npm run typecheck` and `npm test` for checks covering slug generation, draft visibility, authentication and upload signatures. Cloudflare deployment requires your own Wrangler configuration and Hyperdrive binding.
