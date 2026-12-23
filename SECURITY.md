# Security

NorthCX Workspace is a private product. Only the newest code on `main` gets security fixes.

## Report a problem

Tell the owner, [@VenkataAnilKumar](https://github.com/VenkataAnilKumar), in a private message. Do not put the details in an issue, a pull request or a commit.

Say:

- what someone could do with the problem
- the commit you saw it on
- the steps that show it, and any logs or code that help

Leave access keys and customers' details out of the report.

If the problem is in code that came from LobeHub and has not been changed here, LobeHub needs to know too. Report it [to them](https://github.com/lobehub/lobehub/security/advisories/new) as well, without naming NorthCX or its customers.

## Where to look

- **NorthCX screens and their calls to the server:** `src/features/NorthCX`, `apps/server/src/routers/lambda/northcx.ts` and `apps/server/src/services/northcx`.
- **The NorthCX server** is a separate program. It checks access keys, runs approved actions and writes the audit log.

## Known and intended

- Anyone who has a file's address, `/f/<id>`, can open the file. The id is random and cannot be listed.
- The sign-in page tells whether an email address has an account.
- Whoever runs the server can read its settings and database, so a problem that already needs that access is not counted.
