# India Calling V2 — Security Controls & Verification Checklist

## Reference Standards: OWASP ASVS v4.0 & OWASP Top 10 API Security

---

### 1. Multi-Tenant Isolation & Anti-IDOR (Insecure Direct Object Reference)
- [x] **Server-Side Context Resolution:** Organization identity is never accepted from client-side URL parameters or request bodies. It is extracted strictly from the verified session token in `src/lib/auth/session.ts`.
- [x] **Tenant Query Scoping:** Every SQL query explicitly scopes by `WHERE organization_id = $context.orgId`.
- [x] **Cross-Tenant Leakage Prevention:** Verified by automated tests (Suite 4 & Suite 6): User from Organization A cannot access Organization B's profile, members, metrics, or audit logs.
- [x] **Immutable Business Category:** The organization's `industry` field is permanently immutable after tenant creation. Validated with explicit 400 rejection in `PATCH /api/organization`.
- [x] **Owner-Restricted Operations:** Legal entity name modifications and owner role transfers are strictly restricted to `ORGANIZATION_OWNER`.

---

### 2. Authentication & Session Security
- [x] **Password Hashing:** `bcryptjs` with salt work factor 10. Passwords never stored in plaintext.
- [x] **Cryptographic Tokens:** Sessions signed with HMAC-SHA256 using a 64-character secret key (`SESSION_SECRET`).
- [x] **HTTP-Only Cookies:** `ic_session` cookie is marked `httpOnly: true`, `sameSite: 'lax'`, and `secure` in production, protecting against XSS session hijacking.
- [x] **Session Expiration:** Set to 7 days with immediate server-side revocation on logout (`POST /api/auth/logout`).
- [x] **Active Status Verification:** Inactive users or deactivated organizations are immediately rejected by `getAuthContext(req)`.

---

### 3. Role-Based Access Control (RBAC)
- [x] **5 Core Roles Defined:** `ORGANIZATION_OWNER`, `ORGANIZATION_ADMIN`, `MANAGER`, `OPERATOR`, `VIEWER`.
- [x] **Granular Permissions Matrix:** 20+ distinct granular permissions implemented in `src/lib/auth/rbac.ts`.
- [x] **Server-Side Guard Enforcement:** Enforced in API Route Handlers via `requireAuth(req, PERMISSIONS.xxx)`.
- [x] **Client-Side Menu Gating:** Navigation items conditionally render according to the authenticated user's permissions.

---

### 4. Injection & Database Security
- [x] **SQL Injection Defense:** All database queries utilize parameterized queries (`pg.Pool.query('... $1, $2', [val1, val2])`). Zero raw string concatenation.
- [x] **Input Validation:** Request bodies validated using strict `zod` schemas (`registerSchema`, `loginSchema`).
- [x] **Transaction Integrity:** Financial and multi-table operations use `withTransaction` for ACID safety.

---

### 5. Audit Logging & Compliance
- [x] **Immutable Audit Trail:** Actions such as `USER_REGISTERED`, `USER_LOGIN`, `ORGANIZATION_UPDATED`, and `MEMBER_ROLE_UPDATED` recorded in `public.audit_logs`.
- [x] **Zero Credential Logging:** Passwords, private keys, and session secrets are never written to audit logs or system console.
- [x] **Client IP & User Agent Tracking:** Included in audit logs for forensic security analysis.
