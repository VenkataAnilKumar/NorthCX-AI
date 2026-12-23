# Change NorthCX Workspace

This is a private product, based on [LobeHub](https://github.com/lobehub/lobehub). Changes go into this repository, not to LobeHub.

1. Set the app up with [docs/setup.md](./docs/setup.md). [AGENTS.md](./AGENTS.md) says how the code is laid out and which rules it follows.
2. Start a branch from `main`, named `<type>/<short-name>`, for example `fix/inbox-reply`.
3. Make the change. A bug fix needs a test that fails without it.
4. Run the checks:

   ```bash
   bun run check
   pnpm run type-check
   ```

   For NorthCX screens, also run the tests in the [README](./README.md#check-a-change).

5. Commit with a plain sentence that says what changed. Every commit is in the owner's name; [CLAUDE.md](./CLAUDE.md) has the settings.
6. Add a line to [CHANGELOG.md](./CHANGELOG.md) if people who use the app will notice the change.
7. Open a pull request to `main` and fill in the template.

Report a security problem the way [SECURITY.md](./SECURITY.md) says, not in an issue.
