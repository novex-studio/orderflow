# OrderFlow

**Multilingual, multi-tenant order management for growing businesses.**

OrderFlow is a SaaS foundation for managing orders, products, customers and day-to-day operations. The interface supports English and Russian and is designed around multiple independent organizations in one application.

## Current status — Phase 1 foundation

This branch contains the initial application shell, bilingual navigation, responsive dashboard and placeholder business pages, plus the initial Prisma data model.

**Not implemented yet:** real authentication, tenant-aware data access, database-backed CRUD, Telegram bot workflows, payments, production notifications and live analytics. All dashboard figures and sample rows are illustrative demo data.

## Stack

- Next.js App Router, React and TypeScript
- Tailwind CSS and Lucide icons
- next-intl (English and Russian)
- Prisma ORM with PostgreSQL
- Zod is planned for validating inputs when real server actions and APIs are introduced

## Requirements

- Node.js 20.9+
- npm 10+
- PostgreSQL for database-backed work in later phases

## Local setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` when you are ready to connect PostgreSQL.
3. Generate the Prisma client: `npm run db:generate`
4. Start the interface: `npm run dev`
5. Open [http://localhost:3000](http://localhost:3000). The locale middleware redirects to the default locale (`en`).

The UI can be explored without a database because Phase 1 uses explicitly labelled demo content.

## Database

The initial schema is in `prisma/schema.prisma`. Organization-owned records carry an `organizationId`; important relations use composite keys so records cannot accidentally be linked across organizations. This schema is a foundation, not a substitute for authorization: every future query and mutation must resolve the active organization from a trusted membership and enforce the tenant boundary server-side.

Run `npm run db:validate` after configuring a valid PostgreSQL connection string.

## Security principles

- Never trust an organization ID supplied by the browser as authorization.
- Resolve organization membership on the server for every protected operation.
- Enforce role permissions server-side; hiding UI controls is not authorization.
- Keep secrets in environment variables; never commit `.env`.
- Store monetary values as integer minor units with an ISO currency code, never floating point.
- Do not count unpaid or cancelled orders as revenue in future analytics.

## Planned phases

1. **Foundation** — app shell, design system, RU/EN routing and initial schema.
2. **Identity and tenancy** — real authentication, organizations, memberships and server-side authorization.
3. **Business operations** — tenant-safe products, customers, categories and orders CRUD.
4. **Telegram** — one shared bot with organization-resolved deep links.
5. **Analytics** — verified order metrics and revenue rules.
6. **Advanced workflows** — roles, automation and operational improvements.
7. **Production readiness** — security review, observability, testing and deployment hardening.

## Telegram architecture (planned)

A single shared Telegram bot will resolve a business from a validated deep-link slug (for example, `shop_<slug>`). The server will resolve the organization and its configuration; a Telegram identity must be scoped to that organization. No bot token or Telegram integration is required in Phase 1.

## License

Proprietary project. Add licensing terms before public distribution.
