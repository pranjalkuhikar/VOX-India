# VOX One

**One platform. Three experiences. One business ecosystem.**

VOX One is an independent product concept for a building-materials business. It brings customer discovery, employee operations, and management insights into one platform.

> This is an independent concept and is not an official VOX India product.

## Product experiences

| App | Audience | Initial capabilities |
|---|---|---|
| Customer | Homeowners, architects, designers | Product discovery, project planning, estimates, enquiries |
| Workspace | Sales and operations teams | Leads, follow-ups, quotations, dealers, orders |
| Admin | Business managers | Business overview, sales analytics, team and catalogue management |

## Architecture

A **modular monolith** in a single npm-workspaces monorepo:

- Three independent React + TypeScript + Vite applications.
- One Node.js + Express + TypeScript API.
- MongoDB for persistent data.
- Shared TypeScript contracts and validation.
- Module boundaries inside one deployable backend; no premature microservices.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

## Repository layout

```text
apps/
  customer/       Customer-facing experience
  workspace/      Employee operations workspace
  admin/          Management dashboard
server/           Express modular-monolith API
packages/shared/  Shared contracts and utilities
docs/             Architecture, security and roadmap
```

## Getting started

Requirements: Node.js 20+, npm 10+, and MongoDB 7+ (local or hosted).

1. Copy `.env.example` to `.env` and set the values.
2. Install dependencies: `npm install`
3. Start MongoDB (or use Docker): `docker compose up -d mongodb`
4. Start all apps: `npm run dev`

The API runs on `http://localhost:4000`; the three Vite apps use ports 5173, 5174 and 5175.

## Scripts

- `npm run dev` — start API and all frontends.
- `npm run build` — build all workspaces.
- `npm run lint` — run lint checks.
- `npm run test` — run available tests.
- `npm run typecheck` — TypeScript checks.

## Security principles

- Role-based access control on the API, not just in the UI.
- Validate all incoming data at the boundary.
- Hash passwords; never store plain-text credentials.
- Keep secrets in environment variables.
- Record important administrative actions in an audit trail.
- Apply rate limits to authentication and sensitive endpoints.

## Project status

This repository starts with the monorepo foundation and application shells. Business workflows will be delivered incrementally; do not treat placeholder screens as production-ready features.
