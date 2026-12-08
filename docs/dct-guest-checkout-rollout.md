# DCT guest checkout rollout

The paid enrollment form shows the direct-to-Stripe guest button only when the backend explicitly enables it. The existing checkout remains the fallback. Fee assistance and sponsorship do not change. Course access still requires a learner account; payment comes first and is linked to the email entered at Stripe after verification.

## Verify before enabling

- Use an isolated Stripe sandbox and a verified test mail recipient. The existing $25 sandbox is not proof that the $6 implementation works. Use the production-equivalent checkout shape and test a $6 course. Never accept test payments as production access.
- From a new mobile session, choose Cloud Fundamentals 101, see the $6 one-time price, and go to Stripe before any DCT account prompt. Confirm no subscription is created.
- On successful payment, confirm the browser return, delivery of the private recovery link, open that link in an independent browser, create or authenticate the matching learner account, and open/reopen the classroom. Also test a wrong email, wrong access link, two attempts to claim the same payment, refund revocation, and cancellation followed by retry.
- Verify Stripe webhook delivery and actual SMTP delivery. Do not enable on any real buyer traffic until these checks pass. Existing account checkout and sponsorship should still work.

## Configuration

New sessions require the explicit `DCT_GUEST_CHECKOUT_ENABLED=true` flag, a dedicated `DCT_GUEST_CLAIM_SECRET` of at least 32 characters, configured transactional SMTP, and the account-bound checkout's existing Stripe and webhook settings. Generate and store the secret in the platform's protected variables, never in source. Keep it backed up securely; rotating it invalidates outstanding private recovery links. Disabling the flag blocks new guest sessions, while paid guests can still claim and receive recovery links if their existing secret and email configuration remain in place.

The claim page does not run third-party analytics or load external assets. Checkout events remain anonymous. Reconcile aggregate successful guest purchases from the processor; the class link or signup counts alone do not establish a paid sale.
