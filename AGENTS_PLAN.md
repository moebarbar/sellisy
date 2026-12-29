# The crew: full build plan for Sellisy's agents

This file says exactly how each agent is built, what it is allowed to do, and what it must prove before sellers can switch it on. [VISION.md](VISION.md) explains why; this file explains how.

Last updated: 2026-12-28

## The standard

We sell work that has been measured, not promises. Three rules follow from that.

1. **Nothing is called "live" until it has passed its test set and run on a real store.** Built-in-code is not live.
2. **Every number shown to a seller is real.** No sample figures dressed up as results. Where we show an example, it is labelled as an example.
3. **Revenue claims are measured against customers the agent did not touch.** If we cannot show the difference, we do not claim it.

## Where things stand today

| Agent | State |
|---|---|
| Support chatbot | Built. Tested with fake data only. Not yet run on a real store. |
| Reputation | Built. Tested with fake data only. |
| Customer growth | Built. Tested with fake data only. |
| Finder (Pinterest) | First version built: drafts a pin with an AI picture, posts after approval. Tested with fake data only; not yet run against the real Gemini or Pinterest services. |
| Graphics | Image generation exists as part of the finder. Not yet a standalone agent. |
| Sales chatbot, Offers, Marketing, Website builder, Sublevel builder, Governor | Not built. |

## What every agent shares

### Two AI providers, one engine

- **Claude** reasons, writes and decides which tool to use.
- **Gemini** makes images. Claude cannot generate images; it can look at them.
- Sellisy's server sits between them. Claude writes the brief, the server sends it to Gemini, and Claude can inspect the result before the seller sees it.
- Each job names its model in one place, so a model can be swapped without touching the agents.

### Store memory

Every agent reads the same facts: products, prices, orders, customer history, reviews, FAQ. An agent may only state what these sources returned.

### Brand kit (to build)

Per store: logo, colours, fonts, tone of voice, three to five example images, words to avoid. Graphics, marketing and the website builder all depend on it. Without it the output looks generic.

### Controls (already built)

- **Approval.** Anything that moves money always waits for the seller. Anything public waits unless the seller chose automatic.
- **Scope.** Which store and which customer an agent acts on is set by the server, never by the AI.
- **Budget.** Each agent has a monthly cap, each plan has a ceiling, and the platform has a daily safety limit. Image costs count against the same cap.
- **Run log.** Every step, tool call and cost is recorded and shown to the seller.

### The quality system (to build, before any new agent is switched on)

1. **Test set per agent.** 50 to 100 realistic cases with a written standard for a good result. Every change to a prompt or model is scored against it.
2. **Shadow mode.** On our own store first: the agent drafts and nothing is sent. We grade the drafts.
3. **Seller edits feed back.** When a seller changes a draft before approving, the change is saved as that store's voice.
4. **Holdout groups.** For anything that claims revenue, about 10% of eligible customers get nothing. We report the difference.
5. **A pass mark.** An agent is offered in "automatic" mode only after sellers approve at least 80% of its drafts unchanged.

## The agents

Each entry lists the job, how it works, what it may do, and how we judge it.

### 1. Support chatbot (built)

- **Job.** Answer buyers after purchase: lost download links, how-to questions, order questions.
- **How.** Claude with tools for store info, product search, the customer's own orders, re-sending a download link, replying, and handing over to the seller.
- **May do alone.** Reply to verified buyers when set to automatic; re-send a buyer their own link.
- **Always hands over.** Refunds, disputes, upset customers, legal or safety matters, anything the store info does not cover.
- **Good means.** No invented facts. Correct hand-over on every refund and complaint case in the test set. Seller approves 80% of drafts unchanged.
- **Still to do.** Test set, shadow mode on a real store, a chat window on the storefront (today it answers the contact form by email).

### 2. Sales chatbot (new)

- **Job.** Answer visitors on the storefront before they buy and point them to the right product.
- **How.** Claude with read-only tools: store info and product search. A chat window on the storefront. No access to any customer data.
- **May do alone.** Answer and recommend.
- **Never.** Offer discounts, promise outcomes, collect payment details, discuss other customers.
- **Good means.** Recommends only products that exist, at the real price. Visitors who chat buy more often than those who do not, measured with a holdout.
- **Needs.** Rate limits per visitor and per store, since anyone can open the chat. A cheap model, because volume is high.

### 3. Reputation (built)

- **Job.** Reply publicly to reviews in the seller's voice.
- **How.** Claude with store info, product search, post reply, hand over.
- **May do alone.** Reply to 4 and 5 star reviews when set to automatic.
- **Always asks.** Any review of 3 stars or lower.
- **Good means.** Never argues, never offers anything in exchange for changing a review, never reveals order details.
- **Still to do.** Test set and shadow mode.

### 4. Customer growth (built)

- **Job.** Write past buyers one personal note at the right moment, with the product that fits them next.
- **How.** A daily look-up finds customers 2 to 4 weeks after a purchase, or quiet for 2 to 3 months. Claude reads their history and the catalog and writes one email, or decides to send nothing.
- **Limits.** One email per customer per month. Never to someone who unsubscribed, had a refund, or left 2 stars or fewer. No invented discounts.
- **Good means.** Repeat purchases rise against the holdout group. Unsubscribe rate stays under 1%.
- **Still to do.** Holdout group, test set, shadow mode.

### 5. Offers (next after proof)

- **Job.** Propose bundles, checkout add-ons and membership tiers from products the store already has.
- **How.** Plain database queries find products that are really bought together and customers who bought one but not the other. Claude turns the strongest pairs into a named offer with a short pitch and shows the numbers behind it.
- **Always asks.** Every offer, because it sets a price.
- **Good means.** Each proposal cites real order counts. Accepted bundles raise average order value against stores' own history.
- **Needs.** Enough order history. With fewer than about 30 orders it says so instead of guessing.

### 6. Graphics

- **Job.** Product covers, store banners, social images, Pinterest pins.
- **How.**
  1. Claude writes a precise image brief from the product and the brand kit.
  2. Gemini generates the picture, with no words in it.
  3. Our own templates place the title, price and logo, because image models misspell text.
  4. Claude looks at the result and rejects it if it is off-brand, contains garbled text, or shows a real person or another company's brand.
  5. The seller approves.
- **Never.** Real people, other companies' logos or characters, before-and-after claims, fake reviews or screenshots.
- **Good means.** Seller accepts the first image at least 60% of the time. Zero images with misspelled text reach the seller.
- **Built so far.** Step 2, inside the finder. Separately, product mockups: a seller drops a PDF or picture on the product form and gets four mockups in one fixed Sellisy style (cover, inside, banner, Pinterest), drawn in the browser from their real pages with no AI, plus a listing written by Claude from the file. The standard lives in `client/src/lib/mockups/standards.ts`.
- **How mockup quality is raised (no model training).**
  1. *The standard is code.* Sizes, layouts, shadow and backdrop are fixed in one file, so every mockup matches and a change improves all of them.
  2. *Photo scenes next.* A small library of real-looking scenes (desk, tablet, laptop, hands holding a book), each with a marked blank area. The seller's real page is fitted into that area by code. Scenes are made once, by a designer or by Gemini, and approved by a person before they join the library.
  3. *A reference set.* 30 to 50 mockups we consider excellent become the yardstick. New scenes are compared against them.
  4. *Claude as checker.* It looks at each finished mockup against a short checklist (product readable, nothing cut off, nothing distorted) and rejects failures.
  5. *Learn from sellers.* Which shots sellers keep, replace or delete is recorded per scene. Scenes that are rarely kept are retired.
- **Earlier status note.** Steps 1, 3 and 4 as described are still to build; step 3 needs fonts bundled into the server image.

### 7. Finder (first version built)

- **Job.** Bring new visitors from social platforms and recruit affiliates.
- **Pinterest first**, because pins keep sending traffic for months and suit digital products.
- **How.** The seller connects their Pinterest account and picks a board. A few times a week the agent picks a product that has not been pinned recently, writes a title and description with real search terms, has an image made, and puts the pin in the approval inbox. On approval it is posted with a link to the product page and marked as AI-made.
- **Limits.** At most 5 pins a week per store. Every pin needs approval in this version. One pin per product every two weeks.
- **Good means.** Clicks from Pinterest to the store, and orders from those clicks, shown per pin. Pins that get no clicks teach the agent what to stop making.
- **Needs from the owner.** A Pinterest developer app (trial access first, then standard access), a Gemini key.
- **Later.** Instagram and Facebook through Meta's API, TikTok, then affiliate recruiting. Each platform needs its own approval.

### 8. Marketing and campaigns

- **Job.** Plan and run a launch or a seasonal push across email and social from one calendar.
- **How.** The seller says what they are launching and when. Claude writes one brief (audience, promise, proof, offer), then produces every piece from it: three emails, a set of pins and posts, images from the graphics agent. Everything lands on a calendar the seller can edit.
- **Always asks.** The whole plan is approved once; the seller can set individual pieces to send on schedule after that.
- **Rules.** Email goes through the existing path that adds the unsubscribe link and postal address. No fake deadlines or made-up scarcity.
- **Good means.** Launch revenue against the store's previous launches. Unsubscribes under 1% per send.
- **Depends on.** Graphics, finder, brand kit.

### 9. Website builder

- **Job.** Build a whole store from one paragraph.
- **How.** Claude does not write raw code. It picks a layout and fills a fixed structure: sections, headlines, product descriptions, FAQ, colours from the brand kit. The graphics agent supplies the banner and covers. The result is a draft store the seller reviews and publishes.
- **Why a fixed structure.** It always works on phones, loads fast, and cannot break checkout.
- **Good means.** A seller goes from one paragraph to a store they are willing to publish in under ten minutes, with fewer than five edits.
- **Builds on.** The existing launch wizard and store templates.

### 10. Sublevel builder

- **Job.** Turn a PDF, outline or idea into an interactive product: lessons, quizzes, tasks reviewed by AI.
- **How.** Claude reads the source, proposes a structure, writes each lesson and its checks, and saves a draft Sublevel in the existing builder.
- **Always.** The seller edits and publishes. The agent never publishes.
- **Good means.** Sellers publish the draft. Buyers finish it at a higher rate than they finish a plain file.
- **Rule.** Only from material the seller owns. The agent refuses to rebuild someone else's book or course.

### 11. Governor

- **Job.** A weekly briefing: what changed in the store's economy, what each agent did, and three proposed moves.
- **How.** It reads the scoreboard and the other agents' run logs. Claude writes the briefing and ranks the moves by expected value. Each move is a button that starts the right agent.
- **Takes no action itself.** It proposes; the seller decides; another agent carries it out.
- **Good means.** Every figure in the briefing matches the database. Sellers act on at least one move most weeks.
- **Comes late on purpose.** It is only as useful as the agents it reports on.

## Build order

| Step | What | Why here |
|---|---|---|
| 1 | Finder, Pinterest first version | Built; next is a live run with real keys on our own store |
| 2 | Test sets and shadow mode for support, reputation, growth, finder | Nothing else is switched on until this exists |
| 3 | Brand kit | Graphics, marketing and the website builder need it |
| 4 | Graphics as its own agent, with text templates and Claude's check | Unlocks covers, banners and better pins |
| 5 | Website builder | First impression for every new seller |
| 6 | Sales chatbot | Converts the visitors the finder brings |
| 7 | Offers | Needs order history to be useful |
| 8 | Marketing and campaigns | Combines email, graphics and finder |
| 9 | Governor | Reports on everything above |
| 10 | More platforms for the finder, then affiliate recruiting | Each needs platform approval |

## Cost

| Item | Rough cost |
|---|---|
| One support or review reply | Under 1 cent on the small model |
| One growth email | About 1 cent |
| One generated image | About 3 to 5 cents |
| One pin (text plus image) | About 4 to 6 cents |
| One full store from the website builder | About 30 to 60 cents, mostly images |

These are estimates from list prices. Real figures come from the run log once agents run on live stores.

## What only the owner can do

- Set `ANTHROPIC_API_KEY` and `GEMINI_API_KEY` in Coolify.
- Create the Pinterest developer app, set `PINTEREST_APP_ID` and `PINTEREST_APP_SECRET`, and apply for standard access.
- Apply for Meta developer access for Instagram and Facebook.
- Apply the database migrations by hand (0030 onwards).
- Grade the first batch of drafts in shadow mode.

## Open questions

- **AI images and copyright.** We block real people and other companies' brands in prompts. Whether sellers can claim copyright in AI images varies by country; the terms should say so.
- **Pricing.** Whether images stay inside the plan price or become a paid add-on above a monthly amount.
- **What the dashboard shows today.** Some crew cards show sample numbers and mark unbuilt agents as live. These should be labelled as examples or replaced with real figures before launch.
