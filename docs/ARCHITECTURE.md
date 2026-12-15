# Architecture

## Decision: modular monolith

VOX One starts as one backend application with clear business modules. This keeps local development and deployment simple while preserving boundaries that can be extracted later if scale or team ownership requires it.

## Runtime shape

- Customer, Workspace and Admin are separate React applications.
- All applications call one versioned Express API.
- MongoDB stores business data.
- Shared package contains stable contracts; it must not contain server secrets or database models.

## Backend module boundaries

- Identity & Access: users, sessions, roles and permissions.
- Catalogue: product families, products, finishes and media metadata.
- Projects: customer project drafts and saved selections.
- Estimation: quantity assumptions, estimate versions and quotation requests.
- CRM: leads, ownership, notes and follow-up tasks.
- Dealer Network: dealer profiles and territory assignments.
- Orders: order lifecycle and status history.
- Analytics: read models and reporting queries.
- Audit: security-sensitive and administrative activity.

Modules own their domain logic and persistence. Cross-module work should happen through explicit service interfaces, not by importing another module's internal models.

## API conventions

- Prefix: `/api/v1`.
- JSON request and response bodies.
- Validate request parameters and bodies at the edge.
- Consistent error shape: `{ "error": { "code": "...", "message": "..." } }`.
- Pagination for collection endpoints.
- Never trust role or ownership values sent by the browser.

## Deployment direction

Deploy each frontend independently to a static hosting platform and the API as a Node service. Use managed MongoDB, TLS, environment-based secrets, structured logs, backups, health checks and a CI pipeline before production launch.
