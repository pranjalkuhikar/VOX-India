# Authentication API

Base path: `/api/v1/auth`

All endpoints return JSON. Public registration always creates a `customer`; clients cannot submit a role.

## Register

`POST /register`

```json
{
  "name": "Aarav Mehta",
  "email": "aarav@example.com",
  "password": "use-a-unique-password-at-least-12-chars"
}
```

Success: `201` with `data.accessToken` and a safe `data.user` object.

## Sign in

`POST /login`

```json
{
  "email": "aarav@example.com",
  "password": "the-account-password"
}
```

Success: `200` with an access token and safe user object. Send the token on protected requests:

`Authorization: Bearer <accessToken>`

## Current account

`GET /me`

Requires a valid access token. Returns the current active account without its password hash.

## Health check

`GET /api/v1/health`

## Local example

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Aarav Mehta","email":"aarav@example.com","password":"use-a-unique-password-at-least-12-chars"}'
```

Do not use the example password in a real environment. Store access tokens carefully; avoid localStorage for production browser sessions. A production session design should use secure, HttpOnly, SameSite cookies plus CSRF protection, or another reviewed token-storage approach.

## Access control in backend modules

Use both middleware layers for protected business endpoints:

```ts
router.get("/management-only", requireAuth, requireRoles("admin", "manager"), handler);
```

The role must come from the verified server-signed token, never from request body or query parameters.

## Provision an employee or manager

Only an authenticated administrator can create team accounts:

`POST /api/v1/auth/users`

Required header: `Authorization: Bearer <admin-access-token>`

```json
{
  "name": "Team Member",
  "email": "team.member@example.com",
  "password": "use-a-unique-password-at-least-12-chars",
  "role": "sales"
}
```

Allowed roles: `sales`, `operations`, `dealer`, `manager`, `admin`. The endpoint returns a safe user profile and never returns the password hash.

## Create the first administrator

The first administrator must be bootstrapped by an operator with direct access to the server environment and database. Set these environment variables securely, then run:

`npm run bootstrap:admin --workspace @vox/server`

- `VOX_BOOTSTRAP_ADMIN_NAME`
- `VOX_BOOTSTRAP_ADMIN_EMAIL`
- `VOX_BOOTSTRAP_ADMIN_PASSWORD` (minimum 16 characters)

The script refuses to run if an admin already exists. Do not commit these values or put them in source control. After the first admin is created, use the protected provisioning endpoint for additional team accounts.

## Create a team account (administrator only)

`POST /api/v1/auth/users`

Requires an administrator access token. Managers and ordinary employees cannot create accounts.

```json
{
  "name": "Team Member",
  "email": "team.member@example.com",
  "password": "a-unique-password-at-least-12-chars",
  "role": "sales"
}
```

Allowed roles: `sales`, `operations`, `dealer`, `manager`, `admin`. The API returns the new user's safe profile, never the password hash.
