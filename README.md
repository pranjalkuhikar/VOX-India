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

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/API-AUTH.md](docs/API-AUTH.md), [docs/SECURITY.md](docs/SECURITY.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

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
4. For the first administrator only, securely set `VOX_BOOTSTRAP_ADMIN_NAME`, `VOX_BOOTSTRAP_ADMIN_EMAIL` and `VOX_BOOTSTRAP_ADMIN_PASSWORD` (16+ characters), then run `npm run bootstrap:admin --workspace @vox/server`. The script refuses to create another admin if one already exists.\n5. Start all apps: `npm run dev`

The API runs on `http://localhost:4000`; the customer, employee and management apps run at `http://localhost:5173/customer/`, `http://localhost:5174/workspace/` and `http://localhost:5175/admin/`.

## Scripts

- `npm run dev` — start API and all frontends.
- `npm run build` — build all workspaces.
- `npm run lint` — run lint checks.
- `npm run test` — run available tests.
- `npm run typecheck` — TypeScript checks.\n- `npm run bootstrap:admin --workspace @vox/server` — one-time initial admin setup (requires the three bootstrap environment variables).

## Security principles

- Role-based access control on the API, not just in the UI.
- Validate all incoming data at the boundary.
- Hash passwords; never store plain-text credentials.
- Keep secrets in environment variables.
- Record important administrative actions in an audit trail.
- Apply rate limits to authentication and sensitive endpoints.

## Project status

The repository now includes a live customer catalogue, product details and enquiries, saved project planning with material estimates, employee lead and quotation workflows, dealer and order management, inventory tracking with stock reservation, and management analytics for leads, quotations, products and dealers. These features use the VOX One database; they are not official VOX India reporting.

## Container deployment

A Docker/Nginx deployment setup is included. For a production-like local run, copy `.env.example` to `.env`, set a unique `JWT_ACCESS_SECRET`, then run:

```bash
docker compose --profile production up --build -d
```

Open `http://localhost/customer/`, `http://localhost/workspace/` and `http://localhost/admin/`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for first-admin setup and public-launch requirements.

## Important readiness limits

- Orders require an active dealer, active product and enough recorded inventory. Stock is reserved on order creation and restored when an order is cancelled.
- Material estimates are planning estimates only; confirm actual product coverage, installation method and wastage with the supplier.
- CI runs typecheck, lint, build, unit tests, MongoDB-backed API integration tests using an isolated ephemeral database, and Playwright browser smoke flows for the customer, employee and management apps. Browser tests mock API responses; full browser E2E against a deployed test environment, public production hosting, a formal security review and VOX India stakeholder approval are still required.
- Do not add real VOX India customer, dealer, pricing or business data without permission.
