# Security

This is a private product with one supported version: the latest commit on `main`.

## Report a problem

Open a private [security advisory](https://github.com/VenkataAnilKumar/northcx-workspace/security/advisories/new) on this repository. Do not open an issue: issues may be read by more people. Include:

- what someone could do with it
- the steps to reproduce it
- the commit you tested

## Known limits

- **File links:** anyone who has a `/f/:id` address can open that file. The ids are random and are not listed anywhere, but treat such a link like the file itself.
- **Sign-in page:** it tells you whether an email address has an account.
- **Administrators:** whoever can change the server's settings can read everything the app stores.
