# NorthCX agent server

It runs the agents that talk to customers. It decides which actions wait for a person, keeps the audit log, and makes the final check on who may do what. The app asks it for everything on the NorthCX screens.

You normally start it together with the app, with `pnpm dev`: see [the setup guide](../../docs/setup.md). It reads the `.env` at the top of the repository.

| From the top of the repository                          | What it does                                               |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `pnpm agents:install`                                   | Installs Python packages in `.venv` here                   |
| `pnpm agents`                                           | Starts only this server                                    |
| `pnpm agents keys create --name "Name" --role reviewer` | Makes an access key for one person                         |
| `pnpm agents backup --out agents.backup`                | Saves its whole database to one file                       |
| `pnpm agents:test`                                      | Runs its tests                                             |
| `pnpm agents:types`                                     | Writes the API reference and the app's types from the code |

Tests that need PostgreSQL are skipped unless `NORTHCX_TEST_DATABASE_URL` names an empty test database. **They wipe that database.**

## What is here

| Folder      | What it holds                                                                                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `northcx/`  | The server                                                                                                                                                                                                                            |
| `examples/` | A support agent with its actions and test conversations. The server uses it until you set `NORTHCX_REGISTRY` and `NORTHCX_AGENTS_DIR`                                                                                                 |
| `widget/`   | The chat widget for your website. `pnpm build` there puts it in `northcx/static`, which the server serves                                                                                                                             |
| `docs/`     | [Settings and running it](./docs/deployment-guide.md), [models](./docs/model-providers.md), [what it connects to](./docs/network-needs.md), [its API](./docs/api-design.md), [its tables](./docs/database-schema.md) and design notes |
| `scripts/`  | Makes the pinned package lists and the API reference                                                                                                                                                                                  |

This code came from the NorthCX repository. Its comments and design notes still mention "Studio" and "Workspace": those were the older apps for this server, and are not in this repository.

## Licence

Apache-2.0, in [LICENSE](./LICENSE). It covers this folder only. The rest of the repository has [its own licence](../../LICENSE).
