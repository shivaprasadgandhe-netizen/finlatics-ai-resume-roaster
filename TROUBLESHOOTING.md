# Troubleshooting

## "Module not found: Can't resolve 'next-auth/react'" (or sign-in/sign-up silently failing)

This happens if `npm audit fix --force` was run at some point. That command
does not just apply safe patches — it will happily install a **major, breaking
downgrade** of a dependency if npm thinks it "fixes" an advisory. In this
project it force-downgrades `next-auth` from v4 to v3.29.10, an old
pre-App-Router version that doesn't have `next-auth/react`, `getServerSession`,
`NextAuthOptions`, or `next-auth/jwt` — all of which this codebase relies on.
The result: the dashboard fails to build, and sign-in / sign-up requests never
complete because the client-side auth helpers are broken.

**Fix:**

```bash
rm -rf node_modules package-lock.json
npm install
```

This reinstalls from `package.json`, which pins `next-auth` to an exact
`4.24.7`. Verify with:

```bash
npm ls next-auth   # should print next-auth@4.24.7
```

**Going forward:** don't run `npm audit fix --force` on this project. Use
plain `npm audit fix` (no `--force`) — it only applies non-breaking patches.
`package.json` dependencies here are pinned to exact versions
(`save-exact=true` in `.npmrc`) specifically so an install can't silently
drift to an incompatible major version again.

Remaining vulnerabilities flagged by `npm audit` after a clean install (e.g.
`typeorm`, `jsonwebtoken`, `nodemailer`, `jose`) come from optional legacy
adapters inside `@next-auth/prisma-adapter` that this project does not use
(it only uses `PrismaAdapter` with the Credentials + Google providers). They
are safe to leave until you deliberately schedule a next-auth major-version
upgrade and re-test the auth flow.
