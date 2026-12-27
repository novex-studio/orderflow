# OrderFlow

**Multilingual, multi-tenant order management for growing businesses.**

OrderFlow is a SaaS workspace for managing orders, products, customers and day-to-day operations. The interface supports English and Russian and is designed around multiple independent organizations in one application.

## Product scope

- Multi-tenant workspaces with organization-scoped records.
- Roles: Owner, Admin, Manager and Viewer.
- English and Russian interface.
- Responsive desktop and mobile layouts.
- One shared Telegram bot architecture planned for organization-specific entry points.
- Monetary values stored as integer minor units with an ISO currency code.

## Current implementation

### Completed foundation
- Next.js App Router, TypeScript, Tailwind CSS and next-intl.
- Responsive application shell and bilingual demo dashboard.
- Initial Prisma/PostgreSQL data model with tenant-scoped compound relations.
- CI workflow for Prisma validation, TypeScript, ESLint and production build.

### Authentication and tenancy branch
- Better Auth email/password integration.
- Prisma persistence models for users, sessions, accounts and verification.
- Registration and sign-in forms in English and Russian.
- Server-side membership and role-checking helpers.
- Server action for creating an organization and assigning its creator the Owner role.

### Not yet production-ready
- A PostgreSQL database and production auth secret must be configured before authentication can be used.
- Organization selection/onboarding UI is not finished.
- Products, customers and orders still use demo/placeholder content; database CRUD is not yet complete.
- Telegram workflows, live analytics, notifications, billing and payments are not implemented.
- Email verification, password reset, rate limiting, audit logging, automated security tests and production migrations still need to be completed.

## Stack

- Next.js 15, React 19 and TypeScript
- Tailwind CSS and Lucide icons
- next-intl (English and Russian)
- Prisma ORM with PostgreSQL
- Better Auth for email/password sessions
- Zod for server input validation
- Vercel for deployment

## Local setup

1. Use Node.js 22.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
5. Generate the Prisma client: `npm run db:generate`.
6. Apply the schema to a development database: `npx prisma db push`.
7. Start the app: `npm run dev`.
8. Open [http://localhost:3000](http://localhost:3000).

For production, use reviewed Prisma migrations rather than relying on `db push`. Never commit `.env` or real credentials.

## Security model

- Never trust an organization ID supplied by the browser as authorization.
- Resolve the current user from a verified server-side session.
- Verify organization membership on the server for every protected read and mutation.
- Enforce role permissions server-side; hiding UI controls is not authorization.
- Use composite tenant-scoped relations to prevent cross-organization references.
- Keep secrets in environment variables.
- Store monetary values as integer minor units, never floating point.
- Exclude unpaid and cancelled orders from revenue calculations.

## Roadmap

1. Foundation and bilingual responsive UI.
2. Authentication, workspace onboarding and tenant authorization.
3. Database-backed products, categories, customers and orders.
4. Shared Telegram bot with validated organization deep links.
5. Live analytics, audit trail and notifications.
6. Automated tests, security hardening and production deployment.

## Portfolio note

The dashboard's sample figures and sample rows are illustrative demo data. They are not real business metrics. This repository is a work in progress and does not claim that unfinished integrations are live.

## Database provisioning

The repository includes a manually gated GitHub Actions workflow for applying the Prisma schema to the configured Neon database. Keep database credentials in GitHub Actions secrets; never commit them.
