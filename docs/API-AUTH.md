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
