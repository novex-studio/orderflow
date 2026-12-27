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

### Completed foundation
- Next.js App Router, TypeScript, Tailwind CSS and next-intl.
- Responsive bilingual application shell with live workspace state.
- Initial Prisma/PostgreSQL data model with tenant-scoped compound relations.
- CI workflow for Prisma validation, TypeScript, ESLint and production build.

### Authentication and tenancy branch
- Better Auth email/password integration.
- Prisma persistence models for users, sessions, accounts and verification.
- Registration and sign-in forms in English and Russian.
- Server-side membership and role-checking helpers.
- Server action for creating an organization and assigning its creator the Owner role.
- Active workspace selector backed by an HTTP-only cookie and server-side membership validation.

### Database-backed business operations
- Tenant-scoped product creation, editing and deletion with SKU uniqueness handling.
- Tenant-scoped customer creation, editing and deletion; customers referenced by orders cannot be deleted.
- Order creation with up to 30 distinct active catalog products per order, server-calculated line and order totals, status updates and order event history.
- Role-based permissions enforced in server actions: Viewer read-only; Manager create/update; Admin and Owner may also delete.
- Live dashboard metrics and recent orders; completed order value excludes draft, pending, in-progress and cancelled orders.

### Not yet production-ready
- Email verification, password reset, rate limiting, audit logging, automated security tests and production migrations still need to be completed.
- Order entry supports multiple distinct product lines and quantity editing. Product categories, category assignment, and search/filtering across orders, products and customers are implemented. Results are currently capped at 100 per page; full pagination and advanced filtering remain future work.
- Shared Telegram webhook supports organization-specific `shop_<slug>` deep links, tenant-scoped Telegram identity registration, and public active-catalog browsing. The same bot can serve multiple workspaces; `/catalog` uses the most recently opened workspace in that chat.
- In-app notifications are created for Owners, Admins and Managers when a new order is placed, with a workspace-scoped inbox and mark-as-read action.
- Workspace team management supports role-based member updates/removal and single-use email-bound invitation links (7-day expiry); invitations are manually shared, as no email delivery provider is configured.
- Workspace activity combines order event history with an audit log for invitations and membership administration. Product/customer audit coverage can be expanded before production.
- Analytics reads live tenant-scoped data for the last 30 days, compares it with the previous period, shows order status distribution and top completed products, and provides a manager-level CSV export of order details.
- Telegram order placement and outbound Telegram notifications, email verification, password reset, rate limiting, audit logging, automated security tests and production migrations are not yet implemented.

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
- Do not label order value as paid revenue until payment-state tracking exists; the dashboard currently shows completed order value only.

## Roadmap

1. Foundation and bilingual responsive UI.
2. Authentication, workspace onboarding and tenant authorization.
3. Expand business operations with multi-line orders, categories, and search/filtering (pagination remains planned).
4. Shared Telegram bot with validated organization deep links.
5. Customer order placement through Telegram and outbound Telegram notifications.
6. Team management, invitation acceptance and workspace activity history.
7. Complete audit coverage, automated tests, security hardening and production deployment.

## Portfolio note

The authenticated dashboard and analytics page read real workspace data. Users without an active workspace see an onboarding prompt. Telegram catalog browsing is implemented; Telegram order placement, payment processing and production hardening remain unfinished.

## Database provisioning

The repository includes a manually gated GitHub Actions workflow for applying the Prisma schema to the configured Neon database. Keep database credentials in GitHub Actions secrets; never commit them.


## Telegram webhook setup (development / preview)

1. Create one bot with BotFather and set `TELEGRAM_BOT_TOKEN` as a server-only environment variable.
2. Generate a long random `TELEGRAM_WEBHOOK_SECRET` and set it in the same environment.
3. Deploy the application, then configure Telegram's webhook URL as `https://YOUR_HOST/api/telegram/webhook`, passing the same secret as Telegram's `secret_token` parameter to `setWebhook`.
4. A workspace entry link uses `https://t.me/YOUR_BOT_USERNAME?start=shop_WORKSPACE_SLUG`. The slug is resolved server-side; clients cannot choose an organization ID.
5. Users can send `/catalog` to browse active products for the most recently opened workspace in that Telegram chat.

Never expose either Telegram secret in browser code or commit it to the repository.

Database schema changes are applied only by the gated `Provision database schema` workflow on this feature branch; the workflow validates the Prisma schema and runs `prisma db push` against the configured Neon database secret. It does not use `--accept-data-loss`.
