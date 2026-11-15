# India Calling V2 — API Specifications & Contracts

All endpoints run on Next.js 15 Route Handlers (`/api/*`). Authentication is established via signed HTTP-only session cookie `ic_session` or standard `Authorization: Bearer <token>`.

---

## 1. Authentication & Tenant Identity

### `POST /api/auth/register`
Creates a new tenant organization and assigns the registering user as `ORGANIZATION_OWNER`.
- **Request Body:**
  ```json
  {
    "email": "owner@company.com",
    "password": "Min8CharactersPassword!",
    "fullName": "Aman Sharma",
    "organizationName": "Aman Realty",
    "industry": "Real Estate",
    "phone": "+919876543210"
  }
  ```
- **Response (200 OK):**
  Sets `ic_session` HTTP-only cookie.
  ```json
  {
    "success": true,
    "user": {
      "id": "uuid",
      "email": "owner@company.com",
      "full_name": "Aman Sharma"
    },
    "organization": {
      "id": "org_1741...",
      "name": "Aman Realty",
      "slug": "aman-realty-...",
      "industry": "Real Estate",
      "role": "ORGANIZATION_OWNER"
    }
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Validation failure.
  - `409 Conflict`: Email already exists.

---

### `POST /api/auth/login`
Authenticates user and returns active organization context.
- **Request Body:**
  ```json
  {
    "email": "owner@company.com",
    "password": "Min8CharactersPassword!"
  }
  ```
- **Response (200 OK):**
  Sets `ic_session` HTTP-only cookie.
  ```json
  {
    "success": true,
    "user": { ... },
    "organization": { ... }
  }
  ```

---

### `GET /api/auth/me`
Resolves current session user, organization, and RBAC permissions.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "user": { "id": "...", "email": "...", "fullName": "..." },
    "organization": {
      "id": "org_...",
      "name": "...",
      "industry": "...",
      "telephonyRatePerMin": 3.5,
      "balanceInr": 0.0
    },
    "membership": {
      "role": "ORGANIZATION_OWNER",
      "permissions": ["..."]
    }
  }
  ```

---

## 2. Dashboard Analytics

### `GET /api/dashboard/summary?range={today|7d|30d|all}`
Returns real multi-tenant aggregate calling statistics, conversion rates, and audit logs.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "organizationId": "org_...",
    "dateRange": "30d",
    "metrics": {
      "totalCalls": 0,
      "successfulCalls": 0,
      "failedCalls": 0,
      "cancelledCalls": 0,
      "rejectedCalls": 0,
      "noAnswer": 0,
      "queuedCalls": 0,
      "activeCalls": 0,
      "totalDuration": 0,
      "totalLeads": 0,
      "interestedLeads": 0,
      "qualifiedLeads": 0,
      "appointments": 0,
      "totalAgents": 0,
      "activeAgents": 0,
      "callOutcomes": [],
      "callVolumeTrends": [],
      "leadConversion": [],
      "agentPerformance": [],
      "recentActivity": [],
      "campaignSummaries": []
    }
  }
  ```

---

## 3. Organization Management

### `GET /api/organization`
Retrieves tenant organization profile.

### `PATCH /api/organization`
Updates display name, description, contact details, or legal name.
- **Immutability Rule:** Any payload attempting to modify `industry` returns `400 Bad Request`.
- **Owner Rule:** Modifying `legalName` requires `ORGANIZATION_OWNER`.

### `GET /api/organization/members`
Lists all members in the organization. Requires `org:view_members`.

### `PATCH /api/organization/members`
Updates member role. Requires `org:manage_roles`. Only `ORGANIZATION_OWNER` can promote to Admin or transfer Ownership.

---

## 4. Audit Trail

### `GET /api/audit-logs?limit=50&offset=0`
Returns tenant-scoped audit trail of administrative, authentication, and execution events. Requires `audit:view`.
