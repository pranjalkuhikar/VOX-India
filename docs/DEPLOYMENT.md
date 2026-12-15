# Deployment guide

VOX One can be built as two containers: an Express API and an Nginx web server for the three Vite applications. MongoDB data is stored in a named Docker volume.

## Local production-like run

1. Copy `.env.example` to `.env`.
2. Set a unique random `JWT_ACCESS_SECRET` (at least 32 characters). Do not use the example value.
3. Set `CLIENT_ORIGINS` to the exact browser origin, for example `http://localhost` for a local Docker test or `https://vox-one.example.com` after configuring your domain and HTTPS.
4. Start the production profile:

```bash
docker compose --profile production up --build -d
```

5. Open:
   - Customer: `http://localhost/customer/`
   - Employee workspace: `http://localhost/workspace/`
   - Management: `http://localhost/admin/`
   - API liveness: `http://localhost/api/v1/health`\n   - API readiness (includes MongoDB): `http://localhost/api/v1/health/ready`

The API connects to the internal MongoDB service. MongoDB is exposed only on localhost for local administration. The named volume keeps database files when containers are recreated.

## First administrator

Set these values securely in your environment, then run the one-time bootstrap command inside the API container:

```bash
docker compose --profile production exec api npm run bootstrap:admin --workspace @vox/server
```

Required variables: `VOX_BOOTSTRAP_ADMIN_NAME`, `VOX_BOOTSTRAP_ADMIN_EMAIL`, and `VOX_BOOTSTRAP_ADMIN_PASSWORD` (at least 16 characters). Never commit these values.

## Before a public production launch

- Put the web service behind a managed TLS reverse proxy or load balancer and enforce HTTPS.
- Use a managed MongoDB deployment with authentication, private networking, backups and restore tests; do not expose the local MongoDB container to the internet.
- Configure domain-specific `CLIENT_ORIGINS` and `CUSTOMER_APP_URL`.
- Configure secrets through the hosting provider's secret manager.
- Configure email with a verified sender domain if notifications are required.
- Add monitoring, log aggregation, alerting, rate limits at the edge, vulnerability scanning and a tested rollback process.
- Complete the security review and business UAT with VOX India stakeholders before using real customer or company data.

This repository includes deployment configuration; it has not been deployed to a public production environment.
