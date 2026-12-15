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

Success: `201` with `data.accessToken` and a safe `data.user` object. The API also sets a refresh cookie named `vox_refresh`.

## Sign in

`POST /login`

```json
{
  "email": "aarav@example.com",
  "password": "the-account-password"
}
```

Success: `200` with an access token and safe user object, plus the refresh cookie.

Send the access token on protected requests:

`Authorization: Bearer <accessToken>`

## Refresh a session

`POST /refresh`

Send the app-specific refresh cookie. The browser must use `credentials: "include"` and the `X-VOX-Client` header: `customer`, `workspace`, or `management`. The server rotates the opaque refresh token on every successful refresh and returns a new short-lived access token. Each frontend has a separate cookie so signing in to one VOX One app does not overwrite another app session.

- Refresh tokens are stored only as SHA-256 hashes in MongoDB.
- Refresh tokens are HttpOnly, Secure in production, SameSite=Lax, and scoped to `/api/v1/auth`.
- Refresh sessions have a 30-day sliding lifetime by default, configurable with `REFRESH_TOKEN_TTL_DAYS` (1–90 days).
- Reuse of a previously rotated token revokes the session.
- Access tokens include a session ID. Protected requests reject access tokens whose session has been revoked or expired.
- Browser refresh requests with an Origin header must match `CLIENT_ORIGINS`.

## Sign out

`POST /logout`

Revokes the refresh session represented by the cookie and clears it. The session-bound access token is rejected immediately on subsequent protected API requests.

## Sign out on all devices

`POST /logout-all`

Requires an access token. Revokes all refresh sessions for the current user, including the current browser session.

## Current account

`GET /me`

Requires a valid access token. Returns the current active account without its password hash.


## Manage active devices

`GET /sessions` requires the current access token and returns only the signed-in user's active, unexpired sessions. Each item includes a safe session ID, user-agent, IP address, creation time, last activity, expiry, and a `current` marker for the access token's session. Refresh-token hashes and secrets are never returned.

`DELETE /sessions/:sessionId` requires the current access token and revokes only an active session owned by the signed-in user. Invalid IDs return `400`; missing, expired, revoked, or another user's session returns the same `404` response. Revoking the current device also invalidates its access token immediately; the client should clear its local authenticated state. Other devices are rejected on their next protected API request.

## Request a password reset

`POST /password-reset/request`

```json
{ "email": "aarav@example.com" }
```

Always returns the same success message whether or not the account exists. When the account exists, the API emails a single-use reset link. The link expires after 30 minutes. Delivery requires a configured Resend API key and verified sender address.

## Confirm a password reset

`POST /password-reset/confirm`

```json
{
  "token": "one-time-token-from-the-email",
  "password": "a-new-unique-password-at-least-12-chars"
}
```

The token is single-use. A successful reset hashes the new password and revokes every active session for that account.

## Health check

`GET /api/v1/health`

## Local example

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Aarav Mehta","email":"aarav@example.com","password":"use-a-unique-password-at-least-12-chars"}' \
  -c cookies.txt
```

Use `-b cookies.txt` for refresh and logout requests. Do not use the example password in a real environment.

## Cookie and deployment configuration

- `CLIENT_ORIGINS`: exact origins for the customer, employee, and management frontends. CORS credentials are enabled.
- Browser auth requests must send `X-VOX-Client: customer|workspace|management`; older API clients without this header use the legacy `vox_refresh` cookie.
- `REFRESH_TOKEN_TTL_DAYS`: refresh session lifetime; default 30.
- `AUTH_COOKIE_DOMAIN`: optional shared cookie domain, such as `.example.com`, when all apps share a parent domain.
- Production requires HTTPS so the refresh cookie can use the Secure flag.
- Keep the apps on the same site when using SameSite=Lax. If deployment uses separate sites, a reviewed cross-site cookie and CSRF design is required before changing this setting.
- `RESEND_API_KEY`, `EMAIL_FROM`, and `CUSTOMER_APP_URL` are needed for password reset email delivery. The reset link opens the customer app; users can then sign in to their normal workspace.
- Configure a real verified sender and public customer app URL before enabling account recovery in production.

## Access control in backend modules

Use both middleware layers for protected business endpoints:

```ts
router.get("/management-only", requireAuth, requireRoles("admin", "manager"), handler);
```

The role must come from the verified server-signed token, never from request body or query parameters.

## Provision an employee or manager

Only an authenticated administrator can create team accounts:

`POST /users`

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
