# Security baseline

## Identity and access

- Public self-registration always creates the `customer` role. The browser cannot choose an employee, manager, dealer or admin role.
- Protected API routes must use `requireAuth`; privileged routes must also use `requireRoles`.
- Passwords are hashed with bcrypt (12 rounds); password hashes are excluded from normal model queries.
- Access tokens are signed with an environment secret, have a short configurable expiry, and are checked for issuer and audience.
- Authentication endpoints are rate limited.

## Before production

- Add refresh-token rotation and server-side session revocation.
- Add an approved, audited employee/admin provisioning flow; never expose public role elevation.
- Add account lockout/risk controls, email verification and password reset.
- Configure HTTPS, secure secrets management, origin allowlists and production CORS.
- Add audit events for role changes and privileged actions.
- Review privacy, retention, consent and applicable Indian data-protection obligations with qualified stakeholders.
- Add integration tests for token expiry, disabled accounts, access control and database race conditions.

The current implementation is a foundation, not a completed production security review.
