# Change NorthCX-AI

This is a private product. Changes go into this repository.

1. Set the app up with [docs/setup.md](../docs/setup.md). [AGENTS.md](../AGENTS.md) says which rules the code follows, and [docs/architecture.md](../docs/architecture.md) how it is laid out.

2. Start a branch from `main`, named `<type>/<short-name>`, for example `fix/inbox-reply`.

3. Make the change. A bug fix needs a test that fails without it.

4. Run the checks:

   ```bash
   bun run check
   pnpm run type-check
   ```

   For NorthCX screens, also run the tests in the [README](../README.md#change-it).

5. Commit with a plain sentence that says what changed. Every commit is in the owner's name; [CLAUDE.md](../CLAUDE.md) has the settings.

6. Add a line to [the changelog](../docs/changelog.md) if people who use the app will notice the change.

7. Open a pull request to `main` and fill in the template.

Report a security problem the way [SECURITY.md](SECURITY.md) says, not in an issue.
