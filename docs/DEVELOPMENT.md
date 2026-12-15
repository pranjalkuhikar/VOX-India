# Local development guide

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB 7 or a compatible MongoDB Atlas deployment

## Start the monorepo

1. Copy the root `.env.example` to `.env` and set a unique `JWT_ACCESS_SECRET` (at least 32 characters).
2. Start MongoDB with `docker compose up -d mongodb`, or set `MONGODB_URI` to your managed database.
3. Run `npm install` at the repository root.
4. (Optional) Configure `RESEND_API_KEY`, `EMAIL_FROM`, and `CUSTOMER_APP_URL` in the server environment to enable quotation email notifications. Without these values, email is safely skipped.
5. Start the API and all three frontends with `npm run dev`.

Local URLs:

- API: `http://localhost:4000`
- Customer: `http://localhost:5173`
- Employee workspace: `http://localhost:5174`
- Management: `http://localhost:5175`

Each frontend can override the API address with `VITE_API_URL` in its own environment file. The default is `http://localhost:4000`.

## Create the first administrator

Set `VOX_BOOTSTRAP_ADMIN_NAME`, `VOX_BOOTSTRAP_ADMIN_EMAIL` and `VOX_BOOTSTRAP_ADMIN_PASSWORD` in the server environment. Use a unique password with at least 16 characters. Then run:

`npm run bootstrap:admin --workspace @vox/server`

This is a one-time operation. It refuses to create another admin if an admin already exists. Never commit bootstrap credentials.

After signing in to the management app, an administrator can create team accounts from the **Create a team account** panel. Public customer registration cannot assign staff or administrator roles.

## Quality checks

Run from the repository root:

- `npm run typecheck`
- `npm run build`
- `npm test`
- `npm run lint`

The dashboards currently show clearly labelled demo figures. Do not treat them as live company reporting or enter real customer/company data before authorization and the relevant business modules are ready.

## Current authentication limitations

The frontends keep the access token in application memory only; a page refresh signs the user out. Refresh-token rotation, server-side session revocation, password reset, email verification and production cookie/CSRF configuration are not implemented yet. Do not deploy this authentication foundation as a finished production identity system without completing those controls and a security review.


## Automated follow-up reminders

The API checks for due follow-ups once per minute after MongoDB connects. When an open lead reaches its `nextFollowUpAt` time, the assigned employee receives an in-app notification. Each lead and scheduled follow-up timestamp has a unique reminder key, so restarts or multiple API instances do not create duplicate reminders. Changing the follow-up date creates a new reminder schedule.

The scheduler runs inside the API process. It is suitable for this initial single-service setup; for a larger deployment, move it to a dedicated worker or managed job queue. The API must remain running for reminders to be processed. Reminders are in-app only; no SMS or email reminder is sent.
