# INDIA CALLING — NEXT.JS 15 APP ROUTER ARCHITECTURE & INFRASTRUCTURE STANDARD
## Full-Stack SaaS Architecture: Server Components, Route Handlers, Database Pooling & Redis Cache

**Document Version:** 2.0  
**Date:** November 2026  
**Target:** India Calling Production Platform  

---

## 1. Architectural Philosophy & Technology Constraints

India Calling is architected **strictly** as a unified full-stack application built upon the **Next.js 15 App Router**.

### 1.1 Strict Prohibitions
To ensure low operational overhead, unified developer velocity, zero network serialization hops between separate microservices, and rapid deployment on standard cloud container platforms (or Vercel):
- **PROHIBITED:** Spring Boot, Java services, NestJS, Express backend, Python Flask/FastAPI backends, or any separate microservices tier.
- **MANDATED:** All UI rendering, server logic, REST route handlers, webhook processors, authentication checks, billing calculations, and external voice engine integrations MUST run directly within Next.js server runtimes.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        NEXT.JS 15 APP ROUTER                           │
│                                                                        │
│  ┌───────────────────────┐             ┌────────────────────────────┐  │
│  │   Server Components   │             │       Route Handlers       │  │
│  │  - Dashboard Layouts  │             │  - /api/auth/*             │  │
│  │  - SSR Pages          │             │  - /api/agents/*           │  │
│  │  - RBAC Validation    │             │  - /api/campaigns/*        │  │
│  └───────────┬───────────┘             │  - /api/calls/*            │  │
│              │                         │  - /api/billing/*          │  │
│              ▼                         │  - /api/webhooks/bolna     │  │
│  ┌───────────────────────┐             └─────────────┬──────────────┘  │
│  │   Client Components   │                           │                 │
│  │  - Prompt Canvas      │                           │                 │
│  │  - Audio Waveforms    │                           │                 │
│  │  - Real-time Sockets  │                           │                 │
│  └───────────────────────┘                           │                 │
│                                                      │                 │
│         ┌────────────────────────────────────────────┴────────┐        │
│         │              Shared Core Library (src/lib)           │        │
│         │  - db: PostgreSQL Pool & ACID Transactions          │        │
│         │  - redis: Rate Limiter & Concurrency Locks          │        │
│         │  - bolnaService: v2 API Client & Payload Sync       │        │
│         │  - telecomCompliance: TRAI / E.164 Validator        │        │
│         │  - billing: Postpaid Usage & Invoicing Engine       │        │
│         └──────────────────┬──────────────────┬───────────────┘        │
└────────────────────────────┼──────────────────┼────────────────────────┘
                             │                  │
                             ▼                  ▼
                ┌──────────────────┐      ┌───────────┐
                │ PostgreSQL (pg)  │      │   Redis   │
                │ Multi-Tenant DB  │      │  Caching  │
                └──────────────────┘      └───────────┘
```

---

## 2. Directory Structure & Layer Responsibilities

```
src/
├── app/
│   ├── (auth)/                    # Public authentication pages (login, register, forgot)
│   ├── dashboard/                 # Protected tenant workspaces
│   │   ├── page.tsx               # Primary analytics overview
│   │   ├── agents/                # AI Agent Studio (create, edit, test, versions)
│   │   ├── campaigns/             # Batch calling campaigns & dispatch queue
│   │   ├── calls/                 # Call records, transcripts, audio recordings
│   │   ├── leads/                 # Lead management, CSV upload, qualification analysis
│   │   ├── appointments/          # Cal.com synced calendar bookings
│   │   ├── knowledge/             # Knowledge base document indexer
│   │   ├── billing/               # Postpaid Pay-As-You-Go metrics & invoice ledger
│   │   ├── team/                  # Member management & RBAC roles
│   │   └── settings/              # Organization profile & Bolna API key integration
│   ├── api/                       # Next.js Server Route Handlers
│   │   ├── auth/                  # Login, registration, token refresh, /me session
│   │   ├── agents/                # CRUD, versioning, test-call initiation
│   │   ├── campaigns/             # Campaign dispatch, lead queueing
│   │   ├── calls/                 # Single call dispatch, execution status
│   │   ├── billing/               # Unbilled usage, invoices, payment settlement
│   │   ├── webhooks/bolna/        # Inbound webhook ingestion & duration verification
│   │   └── settings/integrations/ # Bolna API key verification & storage
│   ├── layout.tsx                 # Root layout with AuthProvider & global context
│   └── not-found.tsx              # Brand-compliant 404 handler
├── components/                    # Reusable React UI components
│   ├── auth/                      # Session provider & Auth guards
│   ├── ui/                        # Modals, inputs, buttons, sliders, data tables
│   └── agents/                    # Studio tabs (Intelligence, Audio, Languages, Calling, Engine, Tools, Extractions)
└── lib/                           # Server-side business logic
    ├── auth/                      # JWT token generation, cookie parsing, requireSession()
    ├── db/                        # PostgreSQL connection pool with transaction wrappers
    ├── redis/                     # Redis connection & cache helpers
    ├── bolna/                     # Bolna v2 REST API client & bidirectional converters
    ├── compliance/                # Indian telecom regulations & phone normalizers
    └── billing/                   # Postpaid usage calculator & invoice generator
```

---

## 3. Database Connection Pooling & ACID Resilience

India Calling interacts with PostgreSQL using the native `pg` driver, configured with a high-throughput connection pool:
- **Pool Size:** Min 5, Max 20 concurrent connections per Next.js worker.
- **Transaction Safety:** Financial operations (recording call charges and updating unbilled usage) are executed within `db.transaction()` blocks to prevent partial writes.

---

## 4. Redis Caching & Distributed Concurrency Control

Redis serves four primary functions in India Calling:
1. **API Key Cache:** Caches validated Bolna API keys and organization configurations (TTL: 10 minutes) to eliminate redundant database reads during high-frequency call dispatches.
2. **Rate Limiting:** Sliding-window rate limiters prevent API abuse on public endpoints.
3. **Webhook Deduplication:** Bolna execution IDs are locked in Redis for 60 seconds during processing to eliminate race conditions on simultaneous webhook retries.
4. **Active Call Concurrency Tracking:** Maintains atomic counters of live active calls per organization to ensure carrier concurrency thresholds are respected.
