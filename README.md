# IndiaCalling

AI voice agents for Indian businesses. Configure an agent, import contacts, and let it place and answer calls in Hindi, English and other Indian languages, inside the legal calling window. Every transcript, recording, lead and appointment lands back in your workspace.

IndiaCalling is a multi-tenant SaaS. Each organization gets an isolated workspace with its own agents, campaigns, leads, call history, team and billing.

## Features

| Area | What it does |
|---|---|
| Public site | Landing page with product overview and pricing, public Terms of Service |
| Authentication | Sign in, two-step workspace registration, invitations, admin-issued password reset links |
| AI agents | Agent studio (voice, language, prompt, knowledge, transfer, data extraction), sync, test call, pause and activate |
| Calling | Single calls and campaigns that dial one contact at a time with retries |
| Leads and appointments | Import, scoring, AI analysis, assignment to salespeople, appointment booking |
| Call data | History, transcripts, recordings, summaries and reports |
| Compliance | Calling window (09:00 to 21:00 IST), suppression list, consent records, deletion requests |
| Team | Five roles (owner, admin, manager, operator, viewer) with a permission matrix |
| Billing | Per-minute INR metering, ledger, invoices with PDF download and GST lines |
| Super admin | Organizations, impersonation, pricing, service control, maintenance mode, audit log |

## Tech stack

- Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS 3
- PostgreSQL through `pg`, with an embedded PGlite database as a zero-config fallback for local work
- Optional Redis cache with an in-memory fallback
- JWT session cookies, `bcryptjs` password hashing, `zod` request validation
- An external voice provider for placing calls, and Groq or Azure OpenAI for the AI assistant

## Architecture

Requests flow through three layers:

```
src/app        Pages and API route handlers (thin: authenticate, authorize, call a service)
src/lib        Services and infrastructure, written as classes
src/components Shared UI and feature components
```

The backend is object-oriented. Each service is a class that keeps its own state private and is exported as a single shared instance, so callers use `db.query(...)`, `auditService.logAudit(...)`, `rolePolicy.hasPermission(...)` and so on.

| Concern | Class (shared instance) |
|---|---|
| Database access, schema bootstrap, transactions | `Database` (`db`) |
| Roles and permissions | `RolePolicy` (`rolePolicy`) |
| Sessions and authentication | `session.ts` helpers backed by `AuthenticationError` |
| Cache and Redis connection | `CacheService` (`cacheService`), `RedisConnection` (`redisConnection`) |
| Request validation | `RequestValidator` (`requestValidator`) |
| Audit, notifications, compliance, billing | `AuditService`, `NotificationService`, `ComplianceService`, `BillingService` |
| Campaigns and the call queue | `CampaignService`, `CampaignSequentialQueueService` |
| Leads, appointments, knowledge, organizations | `LeadService`, `AppointmentService`, `KnowledgeService`, `OrganizationService` |
| Voice provider and AI assistant | the voice provider service, `AiManagerService`, `GroqService` |
| Metrics | `MetricsTracker` (`metricsTracker`) |

Pages, React components and Next.js route handlers stay as functions, because the framework requires that. Pure helpers with no state, such as date formatting, are plain functions.

## Getting started

```bash
npm install
cp .env.example .env     # then fill in the values
npm run dev              # http://localhost:3000
```

With no reachable `DATABASE_URL`, the app starts an embedded PGlite database in `data/db`. Set `USE_PGLITE=true` to force it. The schema is created and migrated automatically on first use.

In development the demo workspaces are seeded and listed under "Development accounts" on the sign-in page.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production | PostgreSQL connection string |
| `SESSION_SECRET` | Production | Signs session cookies. The app refuses to start in production without it |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | Optional | The platform super admin is created or updated from these on startup. Set both |
| `ENABLE_SUPER_ADMIN` | Optional | Turns the super admin console on or off |
| `NEXT_PUBLIC_APP_URL` | Production | Public address of the site. Also used to build the call-result callback URL |
| `NODE_ENV` | Production | Must be `production` when deployed. Anything else enables demo accounts |
| `DB_POOL_MAX` | Optional | Maximum database connections per instance. Use `3` on serverless |
| `REDIS_URL` | Optional | Enables the Redis cache. Without it the app uses memory |
| `BOLNA_API_KEY`, `BOLNA_BASE_URL`, `BOLNA_WEBHOOK_SECRET`, `BOLNA_TIMEOUT_MS` | For real calls | Voice provider credentials. The webhook secret is required in production |
| `GROQ_*`, `AZURE_OPENAI_*` | For the AI assistant | Language model credentials, see `.env.example` |
| `SEED_DEMO_USERS` | Optional | Set to `true` to seed demo workspaces outside development |
| `USE_PGLITE` | Optional | Force the embedded database |

## Deploying to Vercel with Supabase

1. Create a Supabase project. In **Connect**, copy the **Transaction pooler** connection string (port `6543`). Do not use the direct connection: it is IPv6-only and Vercel cannot reach it.
2. In Vercel, import the repository and add the environment variables above. Set `NODE_ENV=production` explicitly, and do not paste your local `.env` as it is: values like a `localhost` database URL or `NODE_ENV=development` break production.
3. Set the function region close to the database.
4. Deploy. The tables are created automatically on the first request.
5. In Supabase, keep row-level security enabled on every table. The app connects as the database owner, so nothing needs to be exposed through Supabase's public API.
6. Set `BOLNA_WEBHOOK_SECRET` and make sure `NEXT_PUBLIC_APP_URL` is your public address, so the provider can report call results.

## How campaigns work

- A campaign dials one contact at a time, and only between 09:00 and 21:00 IST. Outside that window it pauses.
- Contacts on the suppression list or with revoked consent are skipped.
- A call that has not reported a result after 30 minutes no longer blocks the queue.
- When the provider's result callback cannot reach the server (for example on a local machine), the open campaign page asks the server to reconcile every 20 seconds so the next contact is dialed.

## Security model

- Every API route authenticates the session and checks a named permission on the server. Hiding a button is never the only protection.
- Tenant data is scoped by `organization_id`. A record id from another organization returns 404.
- Roles cannot be escalated above your own, you cannot change your own role, and the last owner cannot be demoted or removed.
- The platform-wide voice provider key can only be changed by a super admin.
- Demo accounts are never created in production unless `SEED_DEMO_USERS=true`.
- Password resets are issued by an owner or admin as a one-hour, single-use link, because there is no email provider.

## Testing

```bash
npm run build                        # type-check and production build
npm test                             # unit tests (run against a throwaway local database)
node scripts/qa_security.mjs         # 118 security checks against a running local server
```

The security script creates and removes test records. Run it against a local development server with no live provider keys, never against production.

## Scripts

| Script | Purpose |
|---|---|
| `scripts/unit_tests.mjs` | Unit tests for schema, roles, sessions, organizations and route handlers |
| `scripts/qa_security.mjs` | End-to-end security and tenant-isolation checks |
| `scripts/migrate_db.mjs` | Applies the schema to a PostgreSQL database (`npm run db:migrate`) |

## Known limitations

- Inbound calling can be configured on an agent, but phone-number provisioning and routing of incoming calls are not built.
- There is no payment gateway. Billing is postpaid with a credit limit, and credits are added manually by a super admin.
- There is no background scheduler. Campaign retries advance only while a campaign page is open or when a reconcile is triggered.
- Google Calendar sync and email notifications are not connected.
- Knowledge search is keyword-based, not a vector index.
