# OrderFlow

**Multilingual, multi-tenant order management for growing businesses.**

OrderFlow is a SaaS workspace for managing orders, products, customers and day-to-day operations. The interface supports English and Russian and is designed around multiple independent organizations in one application.

## Product scope

- Multi-tenant workspaces with organization-scoped records.
- Roles: Owner, Admin, Manager and Viewer.
- English and Russian interface.
- Responsive desktop and mobile layouts.
- One shared Telegram bot for organization-specific entry points.
- Monetary values stored as integer minor units with an ISO currency code.

## Current implementation

### Foundation
- Next.js App Router, TypeScript, Tailwind CSS and next-intl.
- Responsive bilingual application shell with live workspace state.
- Prisma/PostgreSQL data model with tenant-scoped relations.
- CI workflow for Prisma validation, TypeScript, ESLint, dependency audit and production build.
- Database health endpoint at `/api/health`, plus localized loading, error and not-found route states.

### Authentication and tenancy
- Better Auth email/password integration.
- Prisma persistence models for users, sessions, accounts and verification.
- Registration and sign-in forms in English and Russian.
- Email verification and password recovery through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are configured; unverified accounts cannot sign in while verification delivery is enabled. The sign-in page offers a generic resend-verification action. Password-reset links expire after one hour and successful resets revoke active sessions.
- Server-side membership and role-checking helpers.
- Organization creation with the creator assigned the Owner role.
- Active workspace selector backed by an HTTP-only cookie and server-side membership validation.
- Strict per-endpoint authentication rate limits, including verification-email resend throttling. Vercel Production requires Upstash Redis for shared counters across serverless instances; local development and Preview may use process-local counters. Sessions continue to be stored in PostgreSQL as well.

### Business operations
- Tenant-scoped product and customer CRUD with server-side authorization.
- Product categories, category assignment, and search/filtering across orders, products and customers.
- Orders with up to 30 distinct product lines, server-calculated totals, status updates, event history and idempotent form submissions.
- Orders, products and customers use 50-row pagination while preserving active search and filter parameters.
- Role permissions: Viewer read-only; Manager create/update; Admin and Owner may also delete.
- Live dashboard and analytics, including completed order value grouped by the actual completion timestamp and each workspace's IANA timezone (not order creation date or payment revenue), and tenant-scoped CSV export with created/completed timestamps.
- CSV export escapes quotes and neutralizes spreadsheet formula prefixes, including values preceded by whitespace.
- In-app notifications for Owners, Admins and Managers when a new order is placed.
- Team management with role-aware member updates/removal and single-use email-bound invitation links (7-day expiry); sensitive team mutations re-check the actor's current membership role inside the database transaction, and reissued invitations invalidate their previous tokens.
- Accepting a workspace invitation switches the active workspace to the newly joined organization.
- Workspace invitations are disabled until Resend is configured; once configured, invitations are delivered by email and require a verified account email before acceptance.
- Paginated workspace activity timeline combining order events and audit records for invitations, membership and catalog changes; deleting an order preserves a tenant-scoped audit snapshot even though its order events are removed.
- Shared Telegram webhook with organization-specific `shop_<slug>` links, tenant-scoped Telegram identity registration, paginated active catalog browsing (`/catalog [PAGE]`) with stable product IDs, and customer order placement with `/buy PRODUCT_ID [QTY]`.
- Telegram-created orders use server-side product prices, tenant-scoped order records, order-event history and in-app notifications for workspace Owners, Admins and Managers. Each Telegram buyer is linked to a workspace customer record by Telegram user ID; the username is refreshed when available.
- Telegram webhook update IDs are stored uniquely on order events to prevent duplicate orders when Telegram retries a delivery; order confirmations are sent after the database transaction.

## Remaining work before production

- Configure a verified Resend sender and add `RESEND_API_KEY` plus `EMAIL_FROM` to Vercel environments; email verification, invitations and password recovery are implemented but remain disabled until configured.
- Configure an Upstash Redis database and set `UPSTASH_REDIS_REST_URL` plus `UPSTASH_REDIS_REST_TOKEN` in Vercel Production. Local development and Preview may use process-local in-memory counters; Production refuses to start authentication without shared Redis and rejects protected actions if Redis becomes unavailable.
- Complete audit coverage for every sensitive business operation.
- Automated unit tests cover role hierarchy, money parsing, invitation policies, CSV formula-injection handling and Telegram order command validation. PostgreSQL integration tests verify tenant-scoped reads, composite foreign-key isolation for products, categories, customers, orders and order items, and uniqueness of Telegram webhook update IDs in CI.
- Reviewed Prisma migration history and a tested backup/restore procedure.
- Test the Telegram ordering flow on the latest Preview deployment; the additive nullable unique webhook update ID field has already been applied to the connected Neon database. The additive Telegram customer identity and order-completion timestamp migrations are committed but have not been applied to Neon. Staff can link their Telegram account from the Team page using a one-time `/link CODE` command.

- Advanced filtering and broader accessibility checks.
- Production monitoring, operational alerts and security review; `/api/health` currently provides a basic application/database readiness check only.

The current app is a working development/preview build, not a production-hardened service. Resend and Upstash Redis are not yet configured for production. The shared Telegram bot and webhook are configured on Preview; production environment configuration still needs verification. Telegram order attempts are rate-limited per user and workspace. No payment processing is implemented; completed order value must not be described as paid revenue.

## Stack

- Next.js 15, React 19 and TypeScript
- Tailwind CSS and Lucide icons
- next-intl (English and Russian)
- Prisma ORM with PostgreSQL
- Better Auth for email/password sessions
- Upstash Redis for optional distributed auth secondary storage and rate-limit counters
- Zod for server input validation
- Vercel for deployment

## Local setup

1. Use Node.js 22.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
5. Optionally set both Upstash Redis REST variables to enable shared rate limits; otherwise local development uses in-memory counters.
6. Optionally set `RESEND_API_KEY` and a verified `EMAIL_FROM` sender to enable email verification, invitations and password recovery.
7. Generate the Prisma client: `npm run db:generate`.
8. Apply the schema to a development database: `npx prisma db push`.
9. Start the app: `npm run dev`.
10. Open [http://localhost:3000](http://localhost:3000).

For production, use reviewed Prisma migrations rather than relying on `db push`. Never commit `.env` or real credentials.

## Security model

- Never trust an organization ID supplied by the browser as authorization.
- Resolve the current user from a verified server-side session.
- Verify organization membership on the server for every protected read and mutation.
- Enforce role permissions server-side; hiding UI controls is not authorization.
- Use composite tenant-scoped relations to prevent cross-organization references.
- Keep secrets in environment variables.
- Use Upstash-backed shared counters for authentication rate limits in production; the in-memory fallback is per-process only.
- Store monetary values as integer minor units, never floating point.
- Neutralize spreadsheet formula prefixes in generated CSV values.
- Do not label order value as paid revenue until payment-state tracking exists.

## Roadmap

1. Configure the Resend sender and verify password recovery end to end.
2. Configure Upstash Redis in Vercel and verify shared auth rate limits across deployments.
3. Expand automated tests to cover tenant isolation, authorization and database business logic.
4. Expand database integration coverage to membership permissions, invitation races and destructive operations.
5. Deploy the latest Preview after the Vercel rate limit resets, then test Telegram catalog ordering, duplicate-update handling and staff notification delivery end to end.
6. Establish reviewed Prisma migrations, backups, monitoring and operational runbooks.
7. Complete audit coverage, pagination and accessibility review.

## Portfolio note

The authenticated dashboard, catalog, orders, customers, team and analytics pages use workspace-scoped database records. Workspace mutations require explicit organization IDs and re-check membership and role server-side. Users without an active workspace see an onboarding prompt. Telegram catalog browsing, customer order placement and staff account linking are implemented in code; the additive Neon schema update is applied, while the latest order flow still needs a fresh Preview deployment and end-to-end testing. Payment processing is not implemented.

## Database provisioning

The repository includes a manually gated GitHub Actions workflow for the additive Telegram webhook migration. It validates the Prisma schema and executes the reviewed SQL migration with `prisma db execute`; it does not drop columns, rewrite existing rows or use `--accept-data-loss`. Keep database credentials in GitHub Actions secrets; never commit them.

## Telegram database update

The Telegram webhook idempotency field is additive and nullable. The guarded provisioning workflow applies this additive SQL migration with `prisma db execute`; it does not use `db push` or a data-loss override. The migration adding `OrderEvent.telegramUpdateId` has been successfully applied to the connected Neon database.

## Telegram webhook setup (development / preview)

1. Create one bot with BotFather and set `TELEGRAM_BOT_TOKEN` as a server-only environment variable.
2. Generate a long random `TELEGRAM_WEBHOOK_SECRET` and set it in the same environment.
3. Deploy the application, then configure Telegram's webhook URL as `https://YOUR_HOST/api/telegram/webhook`, passing the same secret as Telegram's `secret_token` parameter to `setWebhook`.
4. A workspace entry link uses `https://t.me/YOUR_BOT_USERNAME?start=shop_WORKSPACE_SLUG`. The slug is resolved server-side; clients cannot choose an organization ID.
5. Users can send `/catalog [PAGE]` to browse active products in pages of 30 for the most recently opened workspace in that Telegram chat, then place an order using the exact product ID displayed in the catalog: `/buy PRODUCT_ID [QTY]`. The bot rechecks that product is active in the same workspace and reads its current price from the database. Workspace staff can connect Telegram alerts from the Team page by generating a one-time code and sending `/link CODE` to the bot. The order is created as Pending using the current server-side catalog price; no payment is collected. Telegram retries are deduplicated using the Telegram update ID. Dashboard order creation also uses a per-form idempotency key and a PostgreSQL transaction advisory lock to prevent duplicate orders from repeated submissions.

Never expose either Telegram secret in browser code or commit it to the repository.
