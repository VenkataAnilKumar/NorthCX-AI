# Plan for step 4.2: Connections and channels

An admin connects a shop, email, WhatsApp and SMS inside the app. When this plan was written, it needed someone to edit the settings file on the server and restart it.

Part of the [main plan](./plan.md). Each step below is merged on its own.

## What existed before

| Part                              | On the agent server                                                                          | In the app |
| --------------------------------- | -------------------------------------------------------------------------------------------- | ---------- |
| Email                             | Reads, answers and threads mail. The company's mail system has to pass each message to it    | Nothing    |
| SMS (Twilio) and WhatsApp (Meta)  | Receives and answers messages, checks the sender's signature, limits replies                 | Nothing    |
| Shop systems                      | A settings file describes the shop's API. Five examples, none for a named shop               | Nothing    |
| Other systems with an MCP address | Add, review, approve and switch off, through the API. MCP is a standard way to offer actions | Nothing    |
| Stored passwords and keys         | An encrypted store, used only when the server holds several companies                        | Nothing    |

**One gap matters more than the screens.** The example order look-up takes an order number and nothing else, so a customer who guesses a number could see another person's order. Step 3 closes this before a real shop is connected.

## Who it is for

- **Admin:** sets up, tests, changes and switches off every connection.
- **Agent owner:** sees which actions a connection adds and gives them to an agent.
- **Customer:** writes by email, WhatsApp or SMS and is answered there.

## The screen

One new menu item, **Connections**, next to People, with two lists.

**Channels:** website chat, email, WhatsApp and SMS. Each row shows whether it is on, which agent answers, and when the last message arrived. Opening one shows its form and **Switch off**. Email has a **Send a test** button. WhatsApp and SMS show the address to paste into Meta or Twilio, and when the last message arrived.

**Systems:** the shop and any other system. Opening one shows its actions, each marked "Looks things up" or "Changes something", and which agents use it.

- A saved password or key is never shown again. The form says when it was saved and by whom.
- A failed test says what to do next: "The mail server refused the password. Check it, or make an app password."
- A channel already set in the settings file keeps working, is marked "Set in the settings file", and cannot be changed in the app.
- Telegram and phone calls stay in the settings file. The list shows them only when they are on.

## Rules

1. **Passwords and keys are encrypted** with `NORTHCX_MASTER_KEY`. Without that setting the forms are off and say how to add it. No answer, log or audit entry holds one.
2. **Nothing risky runs by itself.** Every action that changes something in a connected system starts as "always ask a person". An admin may set an amount for refunds; the change is audited.
3. **An order is shown only to its owner.** The customer gives the order number and the email on the order, and the server compares them. The AI does not decide. A wrong pair gets the same answer as an order that does not exist.
4. **Addresses:** public `https` only. An address inside the company's own network is refused unless the settings file allows it. Redirects are not followed.
5. **A change works within 30 seconds**, without a restart, in every running copy of the server.
6. **Switching off is immediate for new messages**, and an agent that tries a switched-off action is told it is unavailable.
7. Only admins see and change connections. Each change is in the audit log: who, what, when, never the secret.

## Steps

Steps 1 to 5 are done. The first two were built together, because a store for passwords is of no use without a form that saves one. Email was tested with a test mail server; a mail provider such as Gmail has not been tried yet. The shop was tested with a real WooCommerce shop on the test machine and a stand-in for the payment company. Other systems were tested with two MCP servers on the test machine, not with a real company's. SMS and WhatsApp were tested with stand-ins for Twilio and Meta, not with a real account.

| Step | What                                     | Done when                                                                                                                                           |
| ---- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | **Base:** encrypted storage and the page | A saved key is unreadable in the database and a backup, and survives a restart. Channels from the settings file are listed. A viewer cannot open it |
| 2    | **Email**                                | A mail sent to a real mailbox is answered in the same thread, after setup in the app only. A wrong password shows a clear message                   |
| 3    | **Shop: WooCommerce**                    | In a real test shop, a customer sees their own order, cannot see another's, and a refund happens once, after a person approves it                   |
| 4    | **Other systems (MCP)**                  | An admin adds an address, reads the actions and approves two. An action the system changes later stops until it is approved again                   |
| 5    | **SMS and WhatsApp**                     | A signed test message is answered through a stand-in for Twilio and Meta, and a wrongly signed one is refused                                       |
| 6    | **Shopify**                              | The checks of step 3, in a Shopify test shop                                                                                                        |

**Email reads the mailbox itself.** The admin gives the address, the mail servers and a password, and the server looks for new mail every 30 seconds. Passing messages in from a mail system keeps working. Mailboxes that only allow "Sign in with Microsoft" or "Sign in with Google" need more work, and are left out until a real account shows what is needed.

**WooCommerce comes first** because it can run on our own machine, so everything can be proved with a real shop and no account. Shopify needs a test shop from the owner.

## What can and cannot be tested here

| Tested for real here                                  | Needs an account from the owner                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------- |
| Email, with a mail server running on the test machine | A Gmail or Microsoft mailbox                                              |
| WooCommerce orders and refunds, in a test shop        | Money going back through a real payment company; Shopify                  |
| MCP, with a test server                               | A real company's MCP server                                               |
| Signatures, limits and errors for SMS and WhatsApp    | A message on a real phone: a Twilio number and a WhatsApp business number |

SMS and WhatsApp also need the agent server to have a public `https` address, because Twilio and Meta send messages to it. The page asks for that address. [The setup guide](./setup.md) says how to publish only those two paths and keep the rest closed.

A step tested only with a stand-in is marked "not tried with a real account" in the README until it has been.

## Left out

- A form for describing any API by hand. The settings file still does it, and MCP covers systems that offer it.
- WhatsApp message templates and marketing messages. This step only answers customers who write first.
- Moving channels from the settings file into the app automatically. An admin enters them once.
