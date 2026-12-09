# Supabase email verification setup

The seller login UI uses Supabase Auth's one-time signup OTP flow.

In the Supabase project used by the production Vercel deployment:

1. Open Authentication > Sign In / Providers > Email and enable email confirmations (Confirm email).
2. Open Authentication > Email Templates > Confirm signup.
3. Set the subject to: Verify your SOLE MARKET PH account.
4. Set the template body to the contents of `confirm-signup.html` in this folder. It must contain `{{ .Token }}` so Supabase sends a 6-digit code rather than only a confirmation link.
5. Ensure the project's Site URL is the production Sole Market PH URL and its redirect allow-list includes that URL.

The login page calls `verifyOtp({ email, token, type: "signup" })`. Verified users can continue using password login without another email code. Unverified existing accounts are sent the same signup confirmation code when they next try to log in.

Use a custom SMTP provider for production delivery. Supabase's default hosted email service is rate-limited and may only deliver to authorized team addresses.
