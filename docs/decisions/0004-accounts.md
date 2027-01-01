# 4. Accounts with Better Auth, behind our own forms

**Status:** accepted, 2026-12-28

- **Better Auth handles passwords and sessions**, in our own database. Passwords are kept only as scrypt
  hashes, and reset links only as hashes.
- **Its web addresses (`/api/auth`) are not published.** Our Server Actions call it directly, so every
  request passes our validation and attempt limits. Signing in with Google or similar would need them.
- **Email addresses must be confirmed**, by pressing a button on our page. Opening the link is not enough,
  because email scanners open links by themselves.
- **Replies never reveal whether an email has an account.** The address's owner is told by email instead.
- **Sessions last 30 days** and are not extended. Changing a password signs out other devices; resetting a
  forgotten one signs out all of them.
- **Attempts are limited** by visitor and by account: signing in, password changes and requested emails.
- **Roles come from the database on every request.** No form can set one. The first administrator is made
  with `npm run user:role`, which needs access to the database and is recorded in the audit log.
- **A guest's cart moves into the account at sign-in.** If both hold an item, the larger quantity wins.
- **Session records keep no network addresses**, only the browser type. Attempt limits use a hash of the address.

## Still to do

- Connect a real email service in `src/server/email/send-email.ts` before launch.
- Changing an email address and closing an account are not offered yet. The privacy policy has to say how
  customers ask for either.
- Order history appears with orders in Milestone 7.
- Administrators should get a second sign-in step before launch (Milestone 8).
