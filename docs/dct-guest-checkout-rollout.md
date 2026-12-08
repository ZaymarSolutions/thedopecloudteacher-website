# DCT guest checkout rollout

The paid enrollment form shows the direct-to-Stripe guest button only when the backend explicitly enables it for Cloud Fundamentals 101 at exactly $6. All other courses and any other price retain the existing sign-in checkout. The existing checkout remains the fallback. Fee assistance and sponsorship do not change. Course access still requires a learner account; payment comes first and is linked to the email entered at Stripe after verification.

## Verify before enabling

- Use an isolated Stripe sandbox and a verified test mail recipient. The existing $25 sandbox is not proof that the $6 implementation works. Use the production-equivalent checkout shape and test a $6 course. Never accept test payments as production access.
- From a new mobile session, choose Cloud Fundamentals 101, see the $6 one-time price, and go to Stripe before any DCT account prompt. Confirm no subscription is created.
- On successful payment, confirm the browser return, delivery of the private recovery link, open that link in an independent browser, create or authenticate the matching learner account, and open/reopen the classroom. Also test a wrong email, wrong access link, two attempts to claim the same payment, refund revocation, and cancellation followed by retry.
- Verify the Stripe webhook and actual receipt of the email in the test inbox; provider acceptance alone does not prove delivery. Do not enable on any real buyer traffic until these checks pass. Existing account checkout and sponsorship should still work.

## Configuration

New sessions require the explicit `DCT_GUEST_CHECKOUT_ENABLED=true` flag, a dedicated `DCT_GUEST_CLAIM_SECRET` of at least 32 characters, a configured transactional email sender, and the account-bound checkout's existing Stripe and webhook settings. Generate and store the secret in the platform's protected variables, never in source. Keep it backed up securely; rotating it invalidates outstanding private recovery links. Disabling the flag blocks new guest sessions, while paid guests can still claim and receive recovery links if their existing secret and email configuration remain in place.

The claim page does not run third-party analytics or load external assets. Checkout events remain anonymous. Reconcile aggregate successful guest purchases from the processor; the class link or signup counts alone do not establish a paid sale.

## Transactional sender via HTTPS (recommended on Railway)

1. Sign into a DCT-owned Resend account. Verify a dedicated sending subdomain such as `mail.thedopecloudteacher.org` using the exact DNS records Resend supplies. Keep existing apex email and web records unchanged. Disable click and open tracking on this subdomain so it does not process private classroom links.
2. Create a sending-only key scoped to that subdomain. Set it directly in Railway as a protected service variable named `DCT_COURSE_EMAIL_RESEND_KEY`. Set `DCT_COURSE_EMAIL_FROM` to `classroom@mail.thedopecloudteacher.org` (or the verified equivalent). Do not put the key in source, support messages or chat. Replies go to the existing DCT Gmail inbox.
3. While guest checkout is still off in production, verify the approved sender using a DCT-controlled test inbox, then run the controlled Stripe sandbox test described above. Do not upgrade plans or enable production guest checkout as part of sender verification.

Legacy SMTP is still supported if explicitly configured and reachable on the hosting plan. The HTTPS integration does not change password reset or any existing email sender.
