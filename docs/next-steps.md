# What is left

## Before a real customer uses it

All of it has to be true. None of it has been checked off yet, except where it says so.

- The example agent's tests passed with the AI model that will be used. So far they ran on Google's free plan, which allows 20 requests a day: see [Tried with real models](../apps/agent-server/docs/model-providers.md#tried-with-real-models).
- The Docker setup was installed from [the setup guide](./setup.md) on an empty machine, and a refund approval worked there. So far this was done in an empty setup on the test machine, with demo replies in place of an AI.
- A backup was restored. This was done with test data.
- One agent server handles more simultaneous conversations than the first customer is expected to have: compare with [the measurements](./architecture.md#how-it-grows).
- Someone outside the project tested its security.
- GitHub's checks pass on `main`.
- The licence allows the planned use. A business use needs checking first: LobeHub's licence limits it.

## Waiting for an account

| What                                           | What it proves or allows                                                                                    |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A paid Google project for the Gemini key       | A complete run on a Gemini 4 model, and a day's cost next to a real bill                                    |
| A Shopify test shop                            | Building the Shopify connection. It has to pass what WooCommerce passed: see below                          |
| A Gmail or Microsoft mailbox                   | Email with a real provider. A mailbox that only allows "Sign in with Google" or "Microsoft" needs more work |
| A Twilio number and a WhatsApp business number | A message on a real phone. So far both ran against stand-ins                                                |
| A shop with a real payment company             | Money going back to a customer. The test shop used a stand-in for the payment company                       |
| Another company's system with an MCP address   | Its actions under **Connections**. So far this ran against two MCP servers on the test machine              |

**Shopify is done when**, in a test shop, a customer sees their own order, cannot see another's, and a refund happens once, after a person approves it.

## Not built

- A form for describing any API by hand. The settings file does it, and MCP covers systems that offer it.
- WhatsApp message templates and marketing messages. Agents only answer customers who write first.
- Policies in the tests under **Simulations**. Trying an agent in the app does follow them.

## Risks

- **LobeHub's fixes.** The app no longer has the same layout as the code it was built on, so their later fixes, including security fixes, have to be copied by hand.
- **Not tested yet:** a real AI model under load, and the Docker setup on another computer.
