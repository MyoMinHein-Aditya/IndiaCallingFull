# IndiaCalling

AI voice agents for Indian businesses. Configure an agent, import leads, and let it place and answer
calls in Hindi, English and other Indian languages, inside the legal calling window, with every
transcript, recording, lead and appointment landing back in your workspace.

IndiaCalling is a multi-tenant SaaS: each organization gets an isolated workspace with its own
agents, campaigns, leads, call history, team and billing.

## What is in the box

| Area | What it does |
|---|---|
| Public site | Landing page with product overview, pricing, a robot mascot and a small pixel game |
| Auth | Sign in, two-step workspace registration, invites, admin-issued password reset links |
| AI agents | Agent studio (voice, language, prompt, knowledge, transfer, data extraction), sync, test call, pause and activate |
| Calling | Single calls, campaigns with cadence and retries, a queue, inbound agent configuration |
| Leads and appointments | Import, scoring, AI analysis, assignment to salespeople, appointment booking |
| Call data | History, transcripts, recordings, summaries, reports |
| Compliance | Calling window (09:00 to 21:00 IST), suppression list, consent records, deletion requests |
| Team | Five roles (owner, admin, manager, operator, viewer), invites, permission matrix |
| Billing | Per-minute INR metering, ledger, invoices with PDF, GST lines |
| Super admin | Organizations, impersonation, pricing, service control, maintenance mode, audit |

## Tech stack

Next.js 15 (App Router), React 18, Tailwind CSS 3, TypeScript. PostgreSQL through `pg`, with an
embedded PGlite database as a zero-config fallback for local work. Redis is optional (an in-memory
fallback is used when it is offline). Sessions are JWT cookies. Voice calls run through an external
voice provider that is configured by the platform operator.

## Getting started

```bash
npm install
cp .env.example .env     # then fill in the values
npm run dev              # http://localhost:3000
```

With no `DATABASE_URL` reachable, the app starts an embedded PGlite database in `data/db`.
Set `USE_PGLITE=true` to force it. The schema is created and migrated automatically on first use.

### Environment variables

See `.env.example` for the full list. The important ones:

- `SESSION_SECRET`: required in production (the app refuses to start without it there).
- `DATABASE_URL`, `REDIS_URL`: optional locally.
- Voice provider credentials and webhook secret: required for real calls. The webhook secret is
  required in production.
- `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`: the platform super admin is created or updated
  from these on startup, in every environment. Choose a strong password and set both in your hosting
  environment. Nothing is stored in source control.
- `SEED_DEMO_USERS=true`: opt in to the demo workspaces outside development (they are skipped in
  production by default).

### Demo accounts (development only)

Seeded automatically when `NODE_ENV` is not `production`: two demo workspaces with owner accounts.
See the "Development accounts" disclosure on the sign-in page.

## Security model

- Every API route authenticates the session and checks a named permission on the server.
  Hiding a button is never the only protection.
- Tenant data is scoped by `organization_id`. A record id from another organization returns 404.
- Role rules: no self role changes, no escalation above your own role, the last owner cannot be
  demoted or removed.
- The platform-wide voice provider key can only be changed by a super admin.
- The calling window is enforced on the server, including campaign auto-advance. Only a super admin
  can bypass it, and the bypass is audit-logged. Suppressed numbers are rejected.
- There is no email provider, so password resets are issued by an owner or admin as a one-hour,
  single-use link.

## Testing

```bash
npm run dev                         # in one terminal
node scripts/qa_security.mjs        # in another
```

`scripts/qa_security.mjs` runs 118 checks against a local server: unauthenticated access,
cross-organization reads and writes, role limits, calling-window and suppression rules, billing
restrictions and the password reset flow. Run it against a throwaway local database with no live
provider keys, because it creates and removes test records.

`npm test` runs the unit tests.

## Known gaps

- Inbound calling can be configured on an agent, but phone-number provisioning and routing of
  incoming calls are not built, so inbound calls are not recorded, analysed or billed.
- No payment gateway. Billing is postpaid with a credit limit, and top-ups are manual credits by a
  super admin.
- No background scheduler. Campaign retries and callback redials advance only when a reconcile is
  triggered.
- Google Calendar sync and email notifications are not connected and report that honestly.
- Document search is keyword based, not a vector index.

Details and evidence are in `docs/FEATURE_PARITY_CHECKLIST.md`.

## Design

The interface follows the "Architectural Ivory" system documented in `docs/DESIGN_SYSTEM.md`: warm
ivory surfaces, ink and saffron taken from the logo, Fraunces for headings and Inter for the
interface. The logo is rendered from `public/icon.svg` and must not be redrawn or recoloured.

## Project layout

```
src/app            Pages and API routes
src/components     UI primitives (ui/), layout shell, landing, auth, agents, dashboard
src/lib            Auth and RBAC, billing, compliance, services, database
scripts            Migrations, diagnostics and the QA suite
docs               Design system, feature parity checklist and audit notes
```
