# SOLE MARKET PH

SOLE MARKET PH is a Next.js marketplace for shoe buyers and sellers in the Philippines. Buyers browse approved On Hand listings and contact sellers directly through their Messenger links. Sellers manage listings, verification, subscriptions, profiles, and referrals.

## Application features

- Public marketplace with search, category filters, price sorting, and On Hand listings
- Seller authentication, dashboard, product submission, and My Products management
- Seller directory and public seller profiles
- Seller verification for Personal Sellers and Business/Page Sellers
- Admin moderation for product listings, seller verification, subscription payments, referrals, reports, support requests, announcements, and account-deletion requests
- ₱99 monthly seller subscription workflow with manual receipt review and admin activation
- Referral invitations and first approved subscription commission tracking
- Community chat, direct conversations, announcements, and optional web push notifications
- Account settings, privacy policy, terms, community guidelines, support, and account deletion pages
- Responsive layouts and persistent light/dark theme preference

## Technology

- Next.js App Router
- React and TypeScript
- Supabase Auth, PostgreSQL, Row Level Security, and Storage
- Vercel production deployment

## Environment variables

Copy .env.example to .env.local and provide the public Supabase connection values:

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- NEXT_PUBLIC_VAPID_PUBLIC_KEY
- VAPID_PRIVATE_KEY (server-only secret)
- VAPID_SUBJECT (for example, a support mailto address)

Web push announcements require a matching VAPID public/private key pair. The public key is used by the browser; keep VAPID_PRIVATE_KEY and any service-role credentials server-side only. Never commit secrets.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Run a production build before deployment:

```bash
npm run build
```

## Database changes

Database migrations are stored in supabase/migrations. Apply new migrations to the intended Supabase project before deploying application code that depends on them. Do not reset production data or replace existing marketplace records when applying updates.

## Production readiness

A successful Vercel build confirms compilation and type-checking; it does not by itself prove every live workflow is operational. Before public launch, test the complete buyer, seller, admin, subscription, referral, verification, notification, and account-deletion flows using dedicated test accounts. Review Supabase Auth settings, storage access, RLS policies, payment verification procedures, and privacy/legal requirements.
