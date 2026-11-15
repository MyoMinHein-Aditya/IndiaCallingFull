# India Calling V2 — Production Architecture Specification

## 1. Executive Architecture Summary

India Calling is architected as a high-performance, single-repository, full-stack Next.js 15 application running on Node.js 22 and PostgreSQL. It functions as the control plane for autonomous multi-tenant voice calling operations, with Bolna AI Cloud serving as the voice execution infrastructure.

```
+---------------------------------------------------------------------------------+
|                                 INDIA CALLING                                   |
|                          Next.js 15 App Router (V2)                             |
+---------------------------------------------------------------------------------+
|  [Presentation Layer]                                                           |
|    - App Router (/dashboard, /login, /register, /settings, /team)              |
|    - React 18 Components with Tailwind CSS Design Tokens                        |
|    - Client-Side Multi-Tenant Navigation Sidebar & Granular UI Guards           |
|                                                                                 |
|  [Server Layer / Control Plane]                                                 |
|    - Next.js Route Handlers (/api/auth, /api/dashboard, /api/organization, etc)|
|    - Edge & Node.js Middleware for Session Authentication & Route Gating        |
|    - Cryptographic Session Resolver (HMAC-SHA256, HTTP-Only Cookie)             |
|    - Strict Tenant Context Derivation (Anti-IDOR)                               |
|    - Granular RBAC Permissions Engine                                           |
|                                                                                 |
|  [Caching & Resilience Layer]                                                   |
|    - Centralized Redis Client (ioredis, localhost:6379)                         |
|    - Tenant-Scoped Cache-Aside Utility with Single-Flight Stampede Defense      |
|    - In-Memory Fallback Map for 100% Offline Resilience                        |
|                                                                                 |
|  [Data Access Layer]                                                            |
|    - Node Postgres (pg.Pool) with Transaction Isolation                         |
|    - Multi-Tenant Relational Schema in PostgreSQL (indiacalling_v2)             |
|    - Immutable Audit Logging Service                                            |
|    - Real-Time Aggregation Service (Zero Mocking)                               |
+---------------------------------------+-----------------------------------------+
                                        | Secure Server-to-Server
                                        v
                    +---------------------------------------+
                    |           EXTERNAL PROVIDERS          |
                    |  - Bolna AI Cloud (Calling Engine)    |
                    |  - ElevenLabs / Deepgram (Voice/STT)  |
                    |  - Google Calendar (OAuth 2.0)        |
                    +---------------------------------------+
```

---

## 2. Technology Stack & Decision Records

| Component | Selected Technology | Architectural Rationale |
|---|---|---|
| **Framework** | Next.js 15.5.29 (App Router) | Unified TypeScript control plane, zero separate backend processes, server actions, route handlers, SSR & SSG. |
| **Language** | TypeScript 5.7+ | Strict compile-time type safety across database entities, API contracts, and UI components. |
| **Database** | PostgreSQL 18 (Local/Cloud) | ACID transactions, native JSONB support for dynamic schemas, relational integrity, row-level isolation. |
| **Styling** | Tailwind CSS 3.4.17 | Brand design tokens (Black `#0A0A0A`, Warm Paper `#F4F0EA`, Electric Orange `#FF6A00`). |
| **Authentication** | Cryptographic JWT + HTTP-Only Cookies | Stateless yet database-backed session validation, immune to XSS token theft, auto-refreshed server context. |
| **Security** | Granular RBAC + Anti-IDOR | Every data access operation validates `organization_id` strictly from verified server session. |

---

## 3. Multi-Tenant Organization Isolation

1. **Tenant Identity Resolution:**
   - Client requests never supply an authoritative `organization_id`.
   - The server inspects the signed `ic_session` HTTP-only cookie, resolves the user identity, queries the active `organization_members` record, and injects the verified `organization_id` into the execution context.
2. **Anti-IDOR Protection:**
   - Every database query for agents, campaigns, leads, calls, settings, and logs includes `WHERE organization_id = $context.org_id`.
   - Modifying URL query parameters or request bodies cannot access another tenant's data.
3. **Immutable Business Category:**
   - The organization's `industry` is established at registration.
   - Any API request attempting to modify the `industry` field is rejected immediately with HTTP 400 Bad Request.
4. **Owner-Governed Legal Identity:**
   - Only users holding the `ORGANIZATION_OWNER` role are authorized to update the formal legal name of an entity.
