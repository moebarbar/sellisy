# The first ten minutes: onboarding plan

How a new seller goes from landing on Sellisy to a live store with products, marketing material and a connected social account. This file covers the guided path (an AI chat), the start-from-scratch path, what the research says, and the order to build it in.

Related: [VISION.md](VISION.md) for why, [AGENTS_PLAN.md](AGENTS_PLAN.md) for how each agent is built.

Last updated: 2026-12-28. Research was done on that date; sources are listed at the end.

## The idea in one paragraph

The front page is a chat box. A visitor says what they want to sell. Sellisy asks a few questions, shows three different looks for their store, and lets them pick. They choose to sell their own products, products from the Sellisy library, or both. Every product they add gets its marketing material made for it: pins, captions, an email. They connect a social account, approve the first posts, and the store is live. Anyone who prefers to build by hand can skip the chat at any point and land in the same editor.

## Positioning: the "first"

Research found these claims are already taken, so we do not use them:

| Claim | Already used by |
|---|---|
| First AI-native commerce platform | Shoplazza, Genstore, Stable Commerce |
| AI co-founder | Nas.io, Kajabi, Genstore |
| Build a store by chatting | Shopify Canvas, Whop, Durable, Wix |
| AI agents run your business | Whop |

What no platform we checked offers together: a product library, marketing material made for every product, and built-in posting to Pinterest.

**Recommended headline:** *The store that markets itself.*

**Recommended "first" claim:** *The first digital-product store where every product arrives with its marketing already made.*

This claim is only true if every product, own or library, gets its material automatically with no exceptions. That is the bar the build has to meet before the line goes on the site. The existing slogan, "Grow your own economy", stays as the brand line.

## What the research says

### Most new stores never sell, and we know why

- A study of 234,781 new stores found about 4% made a sale within 90 days. Only 14% finished setup (a payment method connected and one real product). Of those who finished, 26.5% sold.
- Half of first sales came in the first 14 days, often from people the seller already knew.
- Stores that take card payments and offer two or more kinds of product sold far more often.

**What this means for us:** the first session must end with payouts connected and one real product live. The first two weeks should push the seller to share with people they already know. We should never suggest that social posting alone produces sales.

### Chat onboarding works, but not alone

- Squarespace's data on 6.6 million trials: sites started with AI were published faster (a median of 3.3 days against 4.9) and more were published in the first day (26.8% against 21.6%).
- When offered both, people split about evenly between AI and templates.
- Empty prompt boxes fail because people do not know what to type. Example prompts, a visible alternative path and clear next steps help.
- Re-running the same prompt gives near-identical results. To offer real choices, vary the template and colours deliberately.
- AI-generated pages are generic by default and sometimes have unreadable text on coloured backgrounds. Colour contrast must be checked in code.

### "Autopilot" posting has hard limits

- **Pinterest's rules** say the user must choose each pin that is published, and forbid apps that act without the user considering each action. Posting the same pin from many accounts counts as spam.
- **TikTok** requires the user to see and approve every post, and forbids logos or promotional text added on top of the content.
- **Meta and YouTube** reduce reach for repeated or mass-produced content.

**What this means for us:** posting cannot be fully automatic. The agent prepares everything and the seller approves each post, which can be one tap per post from a weekly queue. Every seller's picture and caption must be made for them; we never send the same post from two accounts. This is already how the Pinterest agent works.

### The library is the biggest risk

- Stripe restricts "get rich quick" products and reselling without added value. PayPal prohibits get-rich-quick schemes. Gumroad and Creem reportedly ban resell-rights products outright.
- The US regulator sued three companies that sold "AI-powered stores" with income promises. The exposure is in the earnings claims.
- Fake or AI-written reviews and testimonials are illegal in the US and EU. This includes sample testimonials shown as real.
- When thousands of sellers list the same product with the same text and pictures, search engines rank one of them, and social platforms treat it as spam.

**What this means for us:** see "Library rules" below.

## What we already have

| Piece | State |
|---|---|
| 16 storefront themes with a live preview that works before a store exists | Ready to reuse |
| One-prompt AI launcher: names the store, picks a theme and one accent colour, adds 4 to 10 library products | Works, but asks one question and publishes without showing the seller anything first |
| Create a store by hand (name, address, theme) | Works |
| Product library | Small today (the code seeds 6 products). Quality web templates and ebooks are being added |
| Seller's own products: files, courses, bundles, subscriptions, pay-what-you-want | Works |
| Pinterest agent: writes a pin, makes the picture, posts after approval | Built, not yet run against the real services |
| 14-day trial of the Growth plan, no card | Works |
| First-steps checklist on the dashboard | Works, has no marketing or social step |

## What is missing or broken today

1. **Fixed on 2026-12-29:** the front-page "What do you sell?" answer was saved and never read. The store launcher now starts from it.
2. **No chat exists anywhere.** The floating "Ask Governor" button shows fixed text.
3. **No product has marketing material.** Nothing is made until the Pinterest agent runs.
4. **Colour choice is one accent colour.** There are no palettes and no font choice.
5. **The launcher publishes without a preview or a choice.** The seller confirms nothing.
6. **Library products carry no licence record.** Nothing in the data says what rights Sellisy holds.
7. **Sellers cannot change a library product's pictures or file.** Every seller's copy looks the same.
8. **Pins use the library's title and price, not the seller's own.**
9. **Fixed on 2026-12-29:** sign-up opened on "Sign in". Buttons that say start or create now open Create Account.
10. **The pricing page disagrees with the product:** "7 storefront themes" (there are 16), "150 imports" (no such limit exists), "Unlimited storefronts" (the limit is 10).
11. **Fixed on 2026-12-29:** the welcome email was never sent. It now goes out when a new account is created.
12. **Fixed on 2026-12-28:** Starter-plan sellers could not add their own products to a store, and a seller could add another seller's product to theirs.

## The flow

### Front page

- The hero is a chat box: "What do you want to sell?" with four example chips and a "Build it myself" link beside it.
- Below the fold the page keeps its sections: the crew, Sublevels, pricing.
- The first answer and the three store previews happen before sign-up. The visitor sees their store before being asked for an email.

### Guided path

| Step | What the seller does | What Sellisy does |
|---|---|---|
| 1. Describe | Says what they sell and who for. Answers at most three follow-up questions (name idea, audience, tone) | Narrates what it is doing instead of showing a spinner |
| 2. Pick a look | Chooses one of three previews | Shows three deliberately different combinations of theme, palette and fonts on their own store name and text |
| 3. Sign up | Email, age check | Saves the draft store to the new account |
| 4. Choose products | Picks: my own, the library, or both | For own products: upload a file or describe it. For the library: shows a short list matched to their niche, which they tick |
| 5. Make it theirs | For each library product, adds one thing of their own: a bonus, a bundle, a niche angle, a new cover | Suggests options and generates a cover in their brand colours |
| 6. Marketing kit | Reviews the kit for each product | Makes 3 pins, 3 captions, 1 launch email and a short product description, in their voice and colours |
| 7. Get paid | Connects Stripe or PayPal | Explains that the store cannot sell until this is done |
| 8. Connect social | Connects Pinterest, picks a board | Queues the first pins for approval |
| 9. Go live | Approves the store and the first posts | Publishes, sends the welcome email, and suggests five people to share the link with |

The seller can leave at any step and return to the same place. Steps 7 and 8 can be skipped and stay on the dashboard checklist.

### Start-from-scratch path

- "Build it myself" opens the theme gallery, then the same editor the guided path ends in.
- Nothing in the chat is unavailable by hand: palettes, product choice, marketing kit and social connection are all reachable from the dashboard.
- The chat stays available as a helper inside the dashboard for sellers who change their mind.

## Library rules

**Direction (owner, 2026-12-28):** the library will be filled with quality products that have real value for the buyer, starting with web templates and ebooks. It will not carry the typical resell-rights filler. The library is small today and grows as products are added.

These rules protect sellers, buyers and Sellisy's payment accounts.

1. **Every library product has a licence on file** that allows Sellisy to let sellers resell, change and rebrand it. No licence record, no listing.
2. **No "make money" products.** Nothing whose pitch is reselling it, and no products that pass on resale rights.
3. **A cap on sellers per product**, published on the product. When it is full, it is full.
4. **Each seller's version must differ.** A seller adds something of their own before a library product can be published, and gets their own cover and text.
5. **Buyers get real value.** Each product is checked for quality before it enters the library.
6. **No income claims anywhere**: not in agent output, templates, the library, or Sellisy's own marketing.
7. **No invented reviews or testimonials.** Sample content in templates is labelled as a sample and never published as real.

## Changes to the plan as first described

| First idea | Change | Why |
|---|---|---|
| Posts go out on their own | The agent prepares, the seller approves each post | Pinterest and TikTok rules require it |
| Every product has marketing already made | Made per seller when they add the product, not shared files | Identical posts from many accounts are treated as spam |
| Sell products from the library | Yes, with a licence record, a seller cap and something added by each seller | Payment processor rules and saturation |
| Colour variations | Curated palettes and font pairs, checked for readable contrast | Generated colours often fail contrast; curated sets are what leading builders use |
| Show templates after the questions | Show three complete previews: theme, colours and their own text together | People judge the whole look, and real variation needs different themes |
| Connect all social media | Pinterest first, then Facebook and Instagram | Each platform needs its own approval; see below |

## Social platforms, in order

| Order | Platform | Why here | What it needs |
|---|---|---|---|
| 1 | Pinterest | Search-driven, pins last for months, links work. Built | Trial access, then a video demo for standard access. Sellers need business accounts |
| 2 | Facebook Pages and Instagram | Highest demand; one Meta app covers both | Business verification and app review, reported at two to three weeks. Instagram captions cannot hold links |
| 3 | Threads | Links work, simple | Its own review |
| 4 | Bluesky, LinkedIn personal | No review needed | A few days of work each |
| 5 | YouTube Shorts, TikTok | Largest reach, but need real video and allow no links | A video maker first. TikTok has an audit with no stated timeline |
| Later | X | Costs $0.20 per post with a link | Seller pays or brings own keys |
| No | Reddit | Hostile to automated promotion | |

We build these connections ourselves. Services that connect to all platforms at once charge per seller account, and all sellers would share the service's standing with each platform.

## Build order

| Phase | What | Result |
|---|---|---|
| 0. Fix the base | Items 1, 8, 9, 10 and 11 from "missing or broken"; check the live library count; add the licence record to library products | The current flow stops losing people |
| 1. Looks | Curated palettes and font pairs for the 16 themes, contrast check, three-preview picker | A seller can choose a look they like |
| 2. Chat on the front page | Chat box, at most three follow-up questions, previews before sign-up, draft saved at sign-up, "Build it myself" link | The guided path up to step 3 |
| 3. Products step | Own, library or both; library matching; the "make it theirs" step; per-seller cover | Steps 4 and 5 |
| 4. Marketing kit | Pins, captions, email and description per product, made per seller, kept on a page per product | Step 6, and the "first" claim becomes true |
| 5. Finish line | Payouts and social connection inside the flow, approval queue, welcome email, "share with five people" prompt | Steps 7 to 9 |
| 6. Second platform | Facebook and Instagram. Start the Meta review during phase 1 because it takes weeks | Posts reach a second audience |

## How we will know it works

| Measure | Target |
|---|---|
| Visitors who type something in the chat | Baseline first, then improve |
| Stores that finish setup (payouts connected, one real product live) | Above 14%, the figure from the large study |
| Finished stores with a first sale in 14 days | Above 13%, half of the study's 90-day figure |
| Sellers who approve at least one post in week one | Baseline first |
| Library products published without the seller's own addition | Zero |

We report these honestly, including when they are poor.

## What only the owner can do

- Confirm how many products are in the live library and what rights Sellisy holds for each.
- Start the Pinterest standard-access application and the Meta business verification.
- Decide the seller cap per library product.
- Have a lawyer review the library licence terms and the no-income-claims policy.
- Correct the pricing page figures, or tell us which are intended.

## Open questions

- **Preview before sign-up costs money per visitor.** It needs a per-visitor limit and a cheap model. The age check must still come before any account is created.
- **Library on the Starter plan.** Today only Growth and Empire can use the library, so a Starter seller choosing "library" meets an upgrade wall. Decide whether the guided path offers a small free allowance.
- **Selling inside AI assistants.** In-chat checkout was scaled back in 2026. For now the useful step is clean product data on every store so assistants can read and recommend it.

## Sources

Onboarding and activation
- Hostinger, first-sale study of 234,781 stores (Dec 2026): hostinger.com/blog/what-it-takes-to-make-your-first-sale
- Squarespace, time to publish with AI (Oct 2026): squarespace.com/blog/how-long-to-build-a-website-with-ai
- BaseKit, AI versus template split (2025): basekit.com/?p=11998
- Crazy Egg, test of 51 AI-generated pages (Oct 2025): crazyegg.com/blog/ai-website-builders-ux-test
- Growth Unhinged, prompt-box patterns (Nov 2025): kylepoyar.substack.com/p/the-new-ux-era

Platform rules
- Pinterest developer guidelines: policy.pinterest.com/en/developer-guidelines
- Pinterest community guidelines: policy.pinterest.com/en/community-guidelines
- TikTok content sharing guidelines: developers.tiktok.com/doc/content-sharing-guidelines
- Meta on unoriginal content (Jul 2025): creators.facebook.com/blog/combating-unoriginal-content
- X API pricing: docs.x.com/x-api/getting-started/pricing

Library and legal
- Stripe restricted businesses (updated Sep 2026): stripe.com/legal/restricted-businesses
- FTC, Operation AI Comply (Sep 2024): ftc.gov/news-events/news/press-releases/2024/09/ftc-announces-crackdown-deceptive-ai-claims-schemes
- WBUR, "Is MRR the new MLM?" (2024): wbur.org/endlessthread/2024/06/28/master-resell-rights-mlm
- Google spam policies: developers.google.com/search/docs/essentials/spam-policies

Competitors
- Shopify Canvas (Oct 2026): techcrunch.com/2026/10/01/shopify-debuts-canvas-a-way-to-build-online-stores-by-chatting-with-ai
- Shoplazza "first AI-native" claim (Apr 2026): techedgeai.com/shoplazza-unveils-first-ai-native-commerce-operating-system-redefining-end-to-end-e-commerce-automation
- Nas.io v2: producthunt.com/posts/nas-io-v2
- Whop AI: layer3labs.io/guides/whop-ai

Some figures in this plan come from vendor or third-party pages and are marked as reported. Nothing here is legal advice.
