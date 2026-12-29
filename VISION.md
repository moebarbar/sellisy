# Sellisy: the plan

This file is the single description of what Sellisy is trying to become and the order we are building it in. Read it before starting any large piece of work. Update it when the plan changes.

Last updated: 2026-12-21

## The one-sentence version

Sellisy is the place where anyone can sell anything, with AI agents that find their customers and keep each customer buying for life.

## Slogan

**Grow your own economy.**

Supporting line: *One customer. A lifetime of income.*

"Economy" means the seller's income. Every store is a small economy, and Sellisy's job is to make it grow.

## Why now

AI has made it cheap to create a product. It has not made it easier to find a customer or to keep one. Most selling platforms stop at the checkout: they take the payment and leave the seller alone with the hard part.

Sellisy starts working where the others stop. We want to be known for one thing: **agents that do real work and make sellers more money**, with a number on the dashboard that proves it.

## Who it is for

- **Creators and solo sellers** who have something to sell and no team for marketing, support or follow-up.
- **Their customers**, who should feel looked after by the store, not chased by it.

## What we are building

Four parts. Each one makes the others more valuable.

### 1. Sell anything

One store for every kind of product, customised the way the seller wants.

- Digital products: ebooks, templates, software, graphics, courses.
- Consulting calls and services.
- Memberships and subscriptions, for digital and physical goods.
- Physical products and monthly boxes.
- A marketplace where buyers discover stores.

### 2. Products people cannot easily build themselves

Plain files are easy to copy and easy for AI to replace. We want sellers to offer things that are alive.

- **Sublevels**: interactive products with lessons, quizzes, hands-on tasks reviewed by AI, and AI playgrounds inside the product. A course that checks your work, not a PDF.
- **Challenges**: time-boxed programs where buyers commit, do the work, and get feedback.
- **Builder agents**: the seller describes what they want and an agent builds the product. The long-term aim is a creation tool for adults that feels closer to a game engine than a form: people make surprising things and sell them.

### 3. Agents that run the business

Every store gets a team of agents. Each agent has a narrow job, a fixed set of tools, a spending limit, and rules about what needs the seller's approval.

| Agent | Job | Status |
|---|---|---|
| Support | Answers customer questions from the store's FAQ, products and order history | Built |
| Reputation | Replies to customer reviews in the seller's voice | Built |
| Customer growth | Writes past customers a personal note at the right moment, with the product that fits them next | Built |
| Offer | Proposes bundles, upsells, memberships and subscriptions from the seller's existing catalog | Next |
| Product | Turns one product into several (an ebook into a Sublevel, an email course, a membership tier) | Planned |
| Finder | Brings new customers: search pages, social posts on autopilot (Pinterest first), affiliate recruiting | First version built: Pinterest pins with AI pictures, posted after approval. Needs platform access to go live |
| Campaign | Plans and runs marketing campaigns across email and social | Planned |

Later, sellers build their own agents in plain language, without code.

How each agent is built, and what it must prove before it is switched on, is in [AGENTS_PLAN.md](AGENTS_PLAN.md).

### 4. Sellisy everywhere

Sellers and buyers should be able to use Sellisy from inside the AI tools they already use. We will publish a connector (MCP) so a seller can run their store from Claude, ChatGPT or any other assistant: "how did my store do this week", "draft a launch for my new course".

## The idea that ties it together: the lifelong customer

A seller's best customer is one they already have. Everything above feeds one loop:

1. **Find** a customer (finder agent, marketplace, affiliates).
2. **Sell** them something worth buying (interactive products, not files).
3. **Look after** them (support and reputation agents).
4. **Bring them back** with the right next thing (customer growth and offer agents).
5. **Show the seller the result** (the economy scoreboard).

**Customer memory** is what makes this work: one picture of each buyer per store, built from what they bought, finished, reviewed and asked. Every agent reads from it.

**The economy scoreboard** is the proof. It shows value per customer, how many came back, and how much revenue followed an agent's work. If that number goes up, Sellisy is doing its job. It is also the thing sellers will share.

## Rules we do not break

These are what make the agents trustworthy. They are already enforced in code and must stay that way.

- **The seller stays in control.** Anything that moves money always waits for the seller. Anything sent in the seller's name waits for approval unless they chose automatic.
- **Agents cannot wander.** Which store and which customer an agent acts on is set by the server, never by the AI.
- **Customers are respected.** Marketing email always has an unsubscribe link and honours it at once. One growth email per customer per month, at most. No invented discounts or fake urgency.
- **Costs are capped.** Every agent has a monthly budget, every plan has a ceiling, and the platform has a daily safety limit.
- **Nothing is destroyed.** Seller and buyer content is never hard-deleted, and buyers keep access to what they paid for.
- **We follow the law by default**: age screening, consent before tracking, clear renewal terms, copyright takedown process, an accurate privacy policy.

## Cost

Agents must be cheap enough to run for every seller, including small ones. The engine is our own, built directly on the model API, so we choose the model per job: a small, inexpensive model for routine work and a stronger one only where it pays for itself. Cost per run is recorded and shown to the seller.

## Build order

Done:

1. The store, checkout, subscriptions, marketplace, affiliates, courses.
2. Legal and safety foundation.
3. Agent engine with approvals, budgets and a run log.
4. Support and reputation agents.
5. Sublevels, first version.
6. Customer memory, customer growth agent, economy scoreboard.

Next, in this order:

1. **Offer agent**: bundles, upsells and memberships from the existing catalog.
2. **Sublevels behind checkout**: sell them like any other product, with completion certificates buyers can share.
3. **Product agent**: one product becomes many.
4. **Plain-language agent builder**: sellers create their own agents.
5. **MCP connector**: run a store from inside any AI assistant.
6. **Finder and campaign agents**: social autopilot, starting with Pinterest.
7. **Physical products and monthly boxes**: shipping, inventory, recurring boxes.

## How we will know it is working

- Value per customer rises for stores that turn agents on, compared with stores that do not.
- The share of customers who buy a second time rises.
- Sellers leave agents on, and move them from "ask me first" to automatic.
- Sellers share their scoreboard.

## Open questions

- **"Sublevels" as a trademark.** A trademark search has not been done. Do not use the ™ mark publicly until it has.
- **Social platforms.** Pinterest and Meta developer access must be applied for before the finder agent can post.
- **Physical products.** Shipping, tax and returns are a large piece of work and need their own plan.
- **Pricing of AI.** Whether agent usage stays inside the plan price or becomes a paid add-on above a limit.
