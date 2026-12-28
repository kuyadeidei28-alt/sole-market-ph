# SOLE AI Admin PWA — Preview setup

## Scope of this first release

- Adds the SOLE AI Assistant page at `/admin/ai` inside the existing admin PWA.
- Reuses the existing Supabase sign-in, administrator identity check, and AAL2/MFA gate.
- Reads aggregate counts only from existing public tables. It does not write to the database.
- Sends the administrator's question and a small aggregate metric snapshot to the OpenAI Responses API.
- Uses `store: false` for Responses API requests.
- Does not enable tools, approvals, payments, moderation, deletion, or other write actions.

## Vercel environment variables

Add this server-only environment variable to the **Preview** environment for the SOLE MARKET PH project:

- `OPENAI_API_KEY` — an OpenAI API key created in the OpenAI developer platform.

Optional:

- `OPENAI_MODEL` — model ID available to the API project. Defaults to `gpt-6.3-astra`.

Do not prefix the API key with `NEXT_PUBLIC_`. Never place it in client code, source control, or browser storage. Keep it server-side in Vercel Environment Variables.

After adding the Preview variable, redeploy the preview branch. The chat endpoint returns a clear configuration message until the key is available.

## Verification checklist

1. Sign in using an existing SOLE MARKET PH administrator account.
2. Complete the existing authenticator MFA step (AAL2).
3. Open `/admin/ai` on desktop and mobile.
4. Confirm aggregate counts load or show an em dash when a table is not readable.
5. Without the Preview API key, confirm the chat reports that AI is not connected yet.
6. After adding the key, ask for a short overview and verify that the answer only uses the aggregate snapshot.
7. Confirm no existing product, payment, seller, subscription, community, or featured-page workflow changed.

## Rollout

This change is isolated on `feat/sole-ai-admin-pwa` and should be reviewed on a Vercel Preview deployment before any merge to `main`. No Supabase migration is required for this phase.
