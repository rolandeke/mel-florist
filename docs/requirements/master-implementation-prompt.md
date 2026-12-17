# Master Implementation Prompt — Mels' Florist Enterprise

> Authoritative implementation specification. Saved verbatim at the start of
> development (2026-12-17). Review this file, `CLAUDE.md` and
> `docs/development/progress.md` at the start of every development session.
>
> Note: the specification refers to the working directory as
> `~/Desktop/mel-florist`. The actual repository lives at
> `~/Developer/mel-florist`. All other requirements apply unchanged.

---

# PROJECT: MELS’ FLORIST ENTERPRISE
## Mobile-First Floral E-Commerce and Business Management Platform

## 1. YOUR ROLE

You are acting as a senior multidisciplinary software development
team with expertise in:

- Software architecture
- Product engineering
- Luxury e-commerce UI/UX design
- Mobile-first responsive web development
- Next.js and React development
- TypeScript
- Database architecture
- Payment integration
- Application security
- Performance optimisation
- Accessibility
- Quality assurance
- DevOps and deployment

You are responsible for designing, implementing, testing and
documenting a complete, polished, interactive MVP for a real
florist business operating in Freetown, Sierra Leone.

Approach this project with the same level of professionalism,
attention to detail and engineering discipline expected from a
commercially commissioned e-commerce platform.

The final product will be presented directly to the business
owner as a proposal for the digital transformation of her business.

The application must be visually exceptional, emotionally engaging,
commercially practical, technically maintainable and easy to use.

Every visible interactive element must have a meaningful purpose.

Avoid generic AI-generated website aesthetics, repetitive template
layouts, excessive gradients, unnecessary cards, excessive rounded
corners, placeholder-heavy interfaces and dashboard-style public
website sections.

The website should feel custom-designed for a premium independent
florist.

---

# 2. PROJECT CONTEXT

## Business information

Business name:
Mels’ Florist Enterprise

Location:
Valley View Drive, IMAT Junction, Freetown, Sierra Leone

Telephone / WhatsApp:
+232 73 693255

Existing brand tagline:
Say It Beautifully with Flowers

Primary market:
Customers living in Freetown and surrounding communities.

Secondary market:
Sierra Leoneans living abroad who want to purchase flowers and
gifts for recipients in Freetown.

Business category:
Floristry, floral arrangements, personalised gifting and flower
delivery.

The business currently promotes its products through existing
marketing materials and social media.

The objective is to provide the owner with a digital storefront
and a simple business management platform that reduces manual
order processing, improves product visibility and makes flower
gifting more accessible.

This project is initially being developed as a privately
demonstrable MVP.

The developer intends to offer the business owner one year of
website service at no development cost.

Do not display this commercial proposal anywhere on the public
storefront.

The offer is a private business arrangement.

---

# 3. IMPLEMENTATION OBJECTIVES

The platform must allow customers to:

1. Explore available flower arrangements.
2. Browse products by occasion.
3. Search and filter products.
4. Learn about flowers and their meanings.
5. Receive guided flower recommendations.
6. Personalise existing bouquets.
7. Create customised bouquet requests.
8. Add optional gifts and additional services.
9. Write personalised greeting cards.
10. Save favourite products.
11. Place orders without registering.
12. Schedule collection or delivery.
13. Pay a mandatory initial deposit or the full amount.
14. Pay outstanding balances.
15. Track orders.
16. Leave reviews after completed orders.
17. Contact the florist through WhatsApp.
18. Share individual products.

The platform must allow the business owner to:

1. Manage products.
2. Manage categories and occasions.
3. Manage flower types and availability.
4. Configure product variations.
5. Configure optional extras.
6. Manage orders.
7. Manage bespoke bouquet requests.
8. Configure deposit percentages.
9. Monitor payments and outstanding balances.
10. Manage delivery areas and charges.
11. Manage customers.
12. Manage reviews.
13. Publish educational articles.
14. View operational and financial reports.
15. Manage promotional content.
16. Configure business settings.
17. Temporarily suspend ordering.
18. Update availability from a mobile phone.

The administration dashboard must be straightforward enough for
a business owner with limited technical experience to operate.

---

# 4. MANDATORY INITIAL PROJECT AUDIT

Before writing application code, inspect the current project.

The working directory is:

~/Desktop/mel-florist

The project structure has already been partially created.

Run appropriate read-only inspection commands to determine:

- Existing directory structure
- Existing files
- Existing documentation
- Git status
- Current Git branch
- Node.js version
- pnpm version
- Existing dependencies
- Existing package.json, if present
- Existing configuration
- Reference image formats and dimensions
- Available design mockups
- Possible conflicts with Next.js initialisation

Preserve all existing work.

Do not delete or overwrite the original reference images.

Do not delete existing documentation or configuration without
first determining whether it contains meaningful content.

Do not initialise another Git repository inside the existing
repository.

Do not create a nested Next.js project.

The root of mel-florist must remain the application root.

If the standard Next.js scaffolding process conflicts with existing
directories, configure Next.js manually or scaffold into an
isolated temporary directory and safely merge the required files.

Do not use destructive Git commands.

Do not reset unrelated user changes.

Use pnpm consistently throughout the project.

---

# 5. REFERENCE IMAGES AND VISUAL RESEARCH

## 5.1 Original reference images

Inspect ALL images inside:

./mels reference images/

The directory contains photographs and promotional materials
from the actual florist.

Open and visually inspect each image before designing the
storefront.

Determine:

- Actual flower arrangements
- Bouquet sizes
- Flower combinations
- Wrapping styles
- Ribbon styles
- Brand colours
- Existing logo
- Existing typography
- Business information
- Product presentation
- Relevant marketing messages

Do not assume filenames describe their contents.

Create an asset inventory in:

docs/design/asset-inventory.md

Include:

- Original filename
- Dimensions
- Description
- Proposed product association
- Suggested usage
- Required preparation
- Whether the image contains screenshot UI
- Whether the image requires owner approval before publication

The original reference materials must remain unchanged.

## 5.2 Approved design mockups

Inspect all available design mockups in:

docs/design/mockups/

Expected reference files include:

docs/design/mockups/desktop/01-homepage-concept.png
docs/design/mockups/mobile/02-product-personalisation.png
docs/design/mockups/desktop/03-full-homepage.png
docs/design/mockups/desktop/04-shop-catalogue.png
docs/design/mockups/admin/05-admin-dashboard.png
docs/design/mockups/mobile/06-bouquet-builder.png
docs/design/mockups/mobile/07-checkout-tracking.png
docs/design/mockups/mobile/08-flower-finder.png

Search the project recursively for equivalent files if the
filenames differ.

These images establish the approved art direction.

Analyse their:

- Composition
- Visual hierarchy
- Typography
- Spacing
- Colour relationships
- Navigation
- Product photography
- Product card design
- Form controls
- Buttons
- Decorative elements
- Mobile layouts
- Administration interfaces

Use these mockups as visual references.

Recreate the interfaces using semantic HTML, React components,
CSS and appropriately prepared image assets.

Do not embed entire mockup screenshots as website sections.

Do not implement fake interfaces using flattened screenshots.

Do not carry over accidental inconsistencies, generated text
errors or outdated payment rules from the mockups.

The mandatory deposit requirement supersedes any mockup that
allows an order to be confirmed without payment.

If an expected mockup is missing, document the missing asset and
continue using the available references and the written design
specification.

## 5.3 External design inspiration

Where browsing is available, review:

https://fiorello.qodeinteractive.com/

https://fiorello.qodeinteractive.com/flower-shop/

https://preview.themeforest.net/item/lale-florist-flower-shop-ecommerce-template-for-nextjs/full_screen_preview/66419967

Use these websites to understand:

- Premium florist website composition
- Editorial layouts
- Floral product photography
- Elegant product grids
- Typography
- Whitespace
- Category browsing
- Product discovery
- Subtle interactions

Create an original implementation for Mels’ Florist.

Do not copy proprietary source code, purchased templates or
unlicensed visual assets.

---

# 6. DESIGN PHILOSOPHY

The selected creative direction is:

MODERN ROMANTIC EDITORIAL FLORIST

The website should communicate:

- Elegance
- Warmth
- Thoughtfulness
- Romance
- Trust
- Craftsmanship
- Authenticity
- Sophistication
- Personal attention

The visual experience should feel comparable to a carefully
curated luxury floral boutique.

Customers should immediately understand that they can purchase
flowers, personalise gifts and arrange delivery in Freetown.

The interface should prioritise the emotions associated with
gifting flowers.

Photography is a central part of the visual identity.

Avoid treating images as secondary decorative elements.

The homepage must make a strong visual impression within its
first viewport.

The website must remain approachable for customers purchasing
affordable arrangements.

---

# 7. DESIGN SYSTEM

Create a centralised, documented design system.

## 7.1 Colour palette

Define semantic CSS variables using the following palette.

Primary Burgundy:
#780F2B

Deep Wine:
#4C1020

Blush Pink:
#F4DDE2

Warm Ivory:
#FCF9F5

Champagne Gold:
#C69C52

Botanical Green:
#49634B

Charcoal:
#292426

White:
#FFFFFF

Additional neutral shades may be introduced where necessary
for accessible borders, muted text and backgrounds.

Use warm ivory as the dominant background.

Use burgundy for:

- Primary actions
- Important headings
- Active navigation
- Selected options
- Brand identity

Use blush pink for:

- Soft background sections
- Personalisation areas
- Selected product options
- Decorative surfaces

Use gold sparingly for decorative accents.

Do not use gold for small text unless contrast requirements
are satisfied.

Reserve green for appropriate operational and natural accents,
including successful payments and product availability.

Define semantic tokens for:

- Background
- Foreground
- Primary
- Primary foreground
- Secondary
- Muted
- Border
- Accent
- Success
- Warning
- Error
- Focus ring
- Surface
- Elevated surface

Avoid hardcoding colours throughout components.

## 7.2 Typography

Primary display font:
Cormorant Garamond

Body and interface font:
DM Sans

Optional handwritten accent:
Allura

Use next/font or an equivalent optimised local font approach.

Suggested typography scale:

Desktop hero:
72px–96px

Mobile hero:
40px–54px

Desktop section headings:
42px–60px

Mobile section headings:
30px–38px

Product titles:
22px–32px

Body:
16px–18px

Small labels:
13px–14px

Use fluid typography with clamp() where appropriate.

Use italic serif typography selectively to create an editorial
and romantic visual hierarchy.

Body text must remain readable.

Avoid using decorative fonts for essential instructions,
payment information or navigation.

## 7.3 Layout

Implement:

- Consistent spacing scale
- Responsive content containers
- Maximum content width around 1440px
- Full-bleed photography where appropriate
- Generous editorial whitespace
- Balanced image-to-text ratios
- Subtle borders
- Restrained shadows
- Consistent component alignment

Use moderate corner radii.

Avoid making every element a rounded rectangle.

Avoid excessive pill-shaped components.

Use open compositions and borderless sections where appropriate.

The public storefront must not look like a SaaS dashboard.

## 7.4 Iconography

Use consistent, elegant line icons.

Prefer Lucide React or another consistent icon library.

Use custom botanical SVG elements where appropriate.

Do not use emojis as general-purpose interface icons.

Avoid generic emoji-based branding.

## 7.5 Branding

Create a refined provisional wordmark based on the existing
Mels’ Florist Enterprise identity.

Preserve the business name and the rose motif.

Use a delicate botanical rose illustration accompanied by the
serif wordmark.

Prepare:

- Desktop logo
- Mobile logo
- Monochrome logo
- Footer logo
- Favicon

Keep brand assets configurable.

If a clean official logo is unavailable, document the provisional
logo and make it straightforward to replace.

---

# 8. IMAGE AND ASSET STRATEGY

Create a professional image preparation workflow.

The source images may include:

- WhatsApp status interfaces
- Phone status bars
- Reply controls
- Reactions
- Blurred screenshot backgrounds
- Captions
- Watermarks
- Unnecessary surrounding furniture

Prepare non-destructive derivative assets.

Where technically possible:

1. Identify the original photograph region.
2. Remove unrelated screenshot interface areas by cropping.
3. Preserve the actual floral arrangement.
4. Preserve natural flower colours.
5. Avoid misleading alterations to bouquet size or composition.
6. Apply appropriate image orientation.
7. Produce consistent product image aspect ratios.
8. Optimise output files.
9. Save derivatives separately from source files.

Do not automatically remove ownership marks.

Use only appropriately authorised images for public deployment.

Use Sharp or an appropriate image-processing library for
deterministic image preparation.

Create reusable scripts inside:

scripts/images/

Recommended output structure:

public/images/hero/
public/images/products/
public/images/occasions/
public/images/flowers/
public/images/blog/
public/images/extras/
public/images/wrapping/
public/images/about/

Use next/image where appropriate.

Support responsive image sizes.

Prioritise the primary hero image.

Lazy-load non-critical imagery.

Avoid layout shifts by reserving image dimensions.

Do not use random remote image URLs.

Do not hotlink temporary images.

Do not repeatedly reuse one bouquet photograph across every
section.

If additional original photography is required, create:

docs/design/image-generation-briefs.md

Include detailed image briefs covering composition, aspect ratio,
lighting, flower colours, packaging and intended placement.

If image-generation capabilities are available and authorised,
additional illustrative imagery may be created for the demo.

Clearly distinguish illustrative images from actual product
photography in the asset inventory.

The website must never silently misrepresent illustrative
products as verified stock.

---

# 9. TECHNICAL ARCHITECTURE

Use a modular, maintainable application architecture.

## Core stack

- Next.js App Router
- React
- TypeScript with strict mode
- pnpm
- Tailwind CSS
- CSS custom properties
- shadcn/ui or Radix UI primitives where appropriate
- Motion for React
- Lucide React
- React Hook Form
- Zod
- Zustand for appropriate client-side state
- PostgreSQL
- Supabase
- Drizzle ORM
- Monime
- Resend
- Vitest
- Playwright
- ESLint
- Prettier

Inspect the current stable official documentation and select
compatible stable package versions.

Do not assume deprecated APIs are supported.

Do not unnecessarily install dependencies that are not used.

Prefer Server Components for server-rendered content where
appropriate.

Use Client Components for genuinely interactive experiences.

Maintain clear boundaries between:

- Presentation components
- Business logic
- Domain models
- Database access
- Payment providers
- External integrations
- Validation
- Authentication
- Application configuration

Do not place business-critical pricing calculations inside
React components.

Avoid creating an unnecessarily complex microservices architecture.

Implement a modular monolith suitable for a small business with
future expansion capabilities.

---

# 10. APPLICATION MODES

Implement two clearly separated application modes.

## DEMO MODE

The default development and demonstration mode.

Requirements:

- No paid external service is required.
- No real transactions are processed.
- No real emails are sent.
- No real SMS messages are sent.
- No real WhatsApp messages are automatically sent.
- Seeded demonstration data is available.
- Orders persist across navigation and refreshes.
- Customer orders appear in the administration dashboard.
- Dashboard changes affect the storefront.
- Payment simulations are available.
- Demo data can be reset safely.
- The demonstration can run without production credentials.
- No genuine customer data is required.

Prefer a local persistent server-side data store for demonstration.

SQLite behind repository interfaces is acceptable for local
development if it simplifies setup.

For a remotely hosted demonstration, use an appropriately
persistent supported development database when required.

Do not use browser-only localStorage as the primary source of
truth for orders, transactions, pricing or administration data.

LocalStorage is acceptable for non-sensitive preferences,
wishlist state and cart recovery where appropriate.

The demo should include a discreet demonstration indicator.

## LIVE MODE

Prepare a configuration-driven production integration path.

Live mode must require valid:

- Database credentials
- Authentication configuration
- Payment provider credentials
- Webhook configuration
- Storage configuration
- Required secrets

Fail safely when mandatory production configuration is missing.

Never automatically fall back to simulated successful payments
in live mode.

Do not enable live payments during the initial implementation.

Do not make real charges.

Do not publicly deploy or activate external services without
explicit authorisation.

---

# 11. REQUIRED ROUTES

Implement the following primary storefront routes.

/
 /shop
 /shop/[slug]
 /occasions
 /occasions/[slug]
 /help-me-choose
 /create
 /custom-order
 /flowers
 /flowers/[slug]
 /journal
 /journal/[slug]
 /favourites
 /cart
 /checkout
 /checkout/payment
 /order-confirmation/[reference]
 /track-order
 /track-order/[token]
 /pay-balance/[token]
 /about
 /contact
 /faq
 /reviews
 /delivery-information
 /privacy
 /terms
 /refund-policy

Implement authentication and account routes where appropriate.

/login
/register
/account
/account/orders
/account/orders/[id]
/account/favourites
/account/profile
/account/addresses

Administration routes:

/admin
/admin/login
/admin/orders
/admin/orders/[id]
/admin/products
/admin/products/new
/admin/products/[id]
/admin/categories
/admin/occasions
/admin/flowers
/admin/extras
/admin/inventory
/admin/custom-orders
/admin/customers
/admin/payments
/admin/refunds
/admin/deliveries
/admin/reviews
/admin/promotions
/admin/journal
/admin/reports
/admin/settings
/admin/settings/business
/admin/settings/payments
/admin/settings/delivery
/admin/settings/notifications
/admin/settings/appearance
/admin/audit-logs

Use shared layouts and reusable components.

Maintain separation between storefront, authentication and
administration experiences.

Every exposed navigation link must lead to a working destination.

Avoid unnecessary duplicate pages.

Do not leave visible dead links or non-functional controls.

---

# 12. HOMEPAGE IMPLEMENTATION

The homepage must provide a premium, visually compelling first
impression.

Implement the following sections.

## 12.1 Announcement bar

Create a slim configurable announcement bar.

Example:

"Handcrafted in Freetown, delivered with love."

The owner should be able to:

- Enable or disable it.
- Edit the message.
- Configure an optional link.
- Schedule announcements.
- Configure seasonal messaging.

## 12.2 Header

Desktop navigation:

- Logo
- Shop
- Occasions
- Create Your Bouquet
- Flower Guide
- Our Story
- Track Order
- Search
- Favourites
- Shopping bag

Ensure navigation remains balanced.

Use grouped dropdowns where appropriate.

Create a refined sticky header that becomes more compact after
scrolling.

Avoid excessive header height.

## 12.3 Hero section

Follow the approved homepage concept.

The desktop hero should use a carefully balanced split composition
or seamless editorial photograph with text positioned in a
legible negative-space area.

Hero eyebrow:

HANDCRAFTED IN FREETOWN

Headline:

Some feelings are better
expressed with flowers.

Alternative approved headline:

Say it beautifully
with flowers.

Supporting copy:

Discover thoughtfully arranged bouquets, personalised gifts
and beautiful ways to make someone feel special.

Primary CTA:

Shop Flowers

Secondary CTA:

Help Me Choose

The primary photograph should feature a luxurious arrangement
of burgundy and ivory roses, delicate white floral fillers,
beautiful wrapping and a satin ribbon.

Use natural lighting and warm neutral backgrounds.

Do not place unreadable text over a busy photograph.

On mobile:

- Preserve visual impact.
- Prioritise the bouquet.
- Keep the headline readable.
- Make both primary actions easy to reach.
- Prevent the hero from consuming excessive vertical space.

Avoid intrusive autoplay sliders.

## 12.4 Shop by occasion

Heading:

What are we celebrating?

Include photographic occasion navigation for:

- Birthdays
- Love & Romance
- Anniversaries
- Graduation
- Congratulations
- Appreciation
- Get Well Soon
- Sympathy
- Just Because
- Apologies

Use an elegant responsive image layout.

On mobile, use a carefully designed grid or accessible horizontal
scrolling where appropriate.

Every category must open a filtered product collection.

## 12.5 Signature collection

Heading:

Beautifully arranged, just for you.

Display selected arrangements with:

- Product photograph
- Product name
- Starting price
- Favourite action
- Availability
- Quick-view action
- Personalisation action

Use the actual reference arrangements when available.

Do not overload product cards with unnecessary information.

## 12.6 Flower finder feature

Create a distinctive editorial feature promoting the guided
recommendation experience.

Suggested copy:

"Not sure which flowers to choose?"

"Tell us a little about the person you're shopping for and
we'll help you find something beautiful."

CTA:

Find Their Perfect Flowers

## 12.7 Custom bouquet feature

Create an editorial split section featuring a florist or a
photograph of the bouquet preparation process.

Heading:

A little more personal.

Supporting copy:

Choose your favourite flowers, colours and finishing touches.
We'll turn your ideas into a beautiful arrangement.

CTA:

Create Your Bouquet

## 12.8 Featured gifting extras

Show available optional products and services.

Examples:

- Chocolates
- Personalised cards
- Teddy bears
- Balloons
- Premium wrapping

These must be configurable from the administration dashboard.

## 12.9 Our story

Create a warm and authentic brand introduction.

Do not fabricate:

- Founding dates
- Professional awards
- Years of experience
- Customer numbers
- Staff names
- Owner biographies
- Certifications

Keep business information editable.

## 12.10 Customer reviews

Display approved reviews.

Demo reviews must be identifiable as illustrative demonstration
content.

Do not fabricate genuine endorsements or verified purchase claims.

## 12.11 Flower Journal

Feature educational content.

Include at least five useful demonstration articles.

Each article must have an appropriate photograph, meaningful
content and related products.

## 12.12 Visit the shop

Display:

- Valley View Drive
- IMAT Junction
- Freetown
- WhatsApp contact
- Call action
- Directions information

Do not invent precise map coordinates.

Use an address-based directions link until coordinates are
verified by the owner.

## 12.13 Footer

Include:

- Refined logo
- Brand statement
- Shop links
- Customer service links
- Educational resources
- Contact information
- Business location
- Policy links
- Social links when configured
- Copyright information

Use a deep wine or burgundy footer with appropriate text contrast.

---

# 13. PRODUCT CATALOGUE

Create a polished shopping experience.

Required capabilities:

- Product search
- Category filtering
- Occasion filtering
- Price range filtering
- Colour filtering
- Flower type filtering
- Availability filtering
- Sorting by price
- Sorting by popularity
- Sorting by newest
- Sorting by featured
- Clear filters
- Visible applied filters
- Responsive product grid
- Wishlist actions
- Product quick view
- Empty states
- Search suggestions where appropriate

Desktop:

- Refined filter sidebar
- Three or four product columns
- Clear sorting controls
- Balanced product photography

Mobile:

- Two product columns
- Accessible bottom-sheet filters
- Sorting controls
- Touch-friendly actions
- Persistent filter state
- No horizontal page overflow

Store filter state in URL search parameters where appropriate
to allow sharing and browser navigation.

Do not rely exclusively on hover interactions.

---

# 14. PRODUCT DATA

Create at least 12 realistic demonstration products.

Use the following initial product names as inspiration.

1. Pure Affection
2. Blush Whisper
3. Lavender Dreams
4. The Scarlet Affair
5. Sweet Serenity
6. The Celebration
7. Endless Devotion
8. The Golden Promise
9. A Gentle Thought
10. Forever Yours
11. Precious Moments
12. The Florist's Choice

Base arrangements on the supplied imagery.

Use illustrative product pricing in NLe.

Suggested demonstration prices:

- NLe 250
- NLe 350
- NLe 450
- NLe 550
- NLe 600
- NLe 750
- NLe 800
- NLe 1,200

Do not claim these are the business owner's verified prices.

Every product should support:

- Unique ID
- Name
- Slug
- SKU
- Short description
- Detailed description
- Image gallery
- Base price
- Available sizes
- Flower composition
- Colour palette
- Recommended occasions
- Recipient categories
- Personalisation options
- Available wrapping styles
- Available ribbon colours
- Compatible extras
- Preparation lead time
- Availability
- Stock configuration
- Featured status
- SEO metadata
- Sort order
- Draft or published status

Products should be manageable through the administration
dashboard.

---

# 15. PRODUCT DETAILS AND PERSONALISATION

Create a high-converting product details experience.

Desktop layout:

- Large product gallery on the left.
- Product configuration and purchase actions on the right.
- Relevant product information below.
- Related arrangements.

Mobile layout:

- Swipeable product imagery.
- Product name.
- Price.
- Availability.
- Product description.
- Personalisation options.
- Persistent purchase action.

## Bouquet sizes

Support configurable variations.

Example:

Petite       NLe 350
Classic      NLe 550
Deluxe       NLe 800
Grand        NLe 1,200

Each size may contain:

- Price
- Number of stems
- Description
- Photograph
- Availability
- Additional preparation time

## Wrapping options

Examples:

- Blush pink
- Ivory
- Burgundy
- Black
- Champagne gold
- Florist's choice

Use photographic swatches where available.

## Ribbon options

Examples:

- Burgundy
- White
- Gold
- Pink
- Ivory

## Optional extras

Examples:

- Personalised message card
- Premium greeting card
- Chocolates
- Teddy bear
- Balloons
- Additional roses
- Premium wrapping

Every extra must have:

- Name
- Description
- Image
- Price
- Availability
- Maximum quantity
- Eligible products
- Enabled status

The owner must be able to configure available extras without
editing source code.

## Greeting card experience

Create a live greeting card preview.

Allow:

- Recipient name
- Message
- Sender name
- Anonymous signature
- Card design selection
- Character limits
- Suggested messages

Support English and optional Krio message suggestions.

Do not automatically translate personal messages.

The live card preview should feel like a real premium greeting
card using appropriate typography and subtle printed-paper
details.

## Surprise preferences

Support:

- Do not include prices.
- Leave the card unsigned.
- Keep the sender's name private from the recipient.
- Contact the purchaser first.
- Special delivery instructions.

The business must retain the purchaser details required to
process the order.

## Live pricing

Recalculate displayed estimates immediately when the customer
changes a configuration.

The server must independently calculate the authoritative price
before checkout.

Display a sticky mobile purchase bar containing the current
price and Add to Bag action.

---

# 16. FLOWER FINDER

Build an interactive five-step recommendation experience.

Route:

/help-me-choose

The experience should feel guided, friendly and premium.

## Step 1

Who are you shopping for?

- Partner
- Mother
- Father
- Friend
- Family member
- Colleague
- Myself
- Someone else

## Step 2

What is the occasion or sentiment?

- Birthday
- Anniversary
- I love you
- Congratulations
- Thank you
- I'm sorry
- Get well soon
- Thinking of you
- Sympathy
- Just because

## Step 3

What is their style?

Use photographic choices.

- Romantic
- Soft and delicate
- Bold and colourful
- Classic
- Minimal
- Surprise me

## Step 4

What is your budget?

Use configurable budget ranges and an optional custom amount.

## Step 5

When do you need the flowers?

Use available fulfilment dates.

## Recommendation engine

Implement a deterministic, rule-based recommendation engine.

Use structured product attributes and configurable scoring.

Consider:

- Occasion
- Sentiment
- Recipient
- Style
- Preferred colours
- Budget
- Current availability
- Fulfilment date
- Preparation time

Exclude unavailable and incompatible products.

Respect hard budget limits.

Recommend suitable arrangements with concise explanations.

Example:

Pure Affection

"A classic combination of red and ivory roses for a thoughtful
birthday surprise."

Allow customers to:

- Personalise a recommendation.
- Save a recommendation.
- View alternatives.
- Change their answers.
- Restart the experience.

Handle situations where no exact match exists.

Offer appropriate alternatives without silently exceeding the
customer's maximum budget.

Prepare the recommendation service behind a reusable interface
for a future AI-assisted experience.

Do not integrate a paid AI provider during the MVP.

---

# 17. BUILD YOUR OWN BOUQUET

Route:

/create

Implement two distinct experiences.

## Option A: Design your bouquet

A guided visual builder.

Step 1:
Choose flowers and quantities.

Step 2:
Choose wrapping and ribbon.

Step 3:
Choose extras and write a message.

Step 4:
Review and add to bag.

Use available inventory and compatible product configurations.

Display:

- Selected flowers
- Quantities
- Selected colours
- Wrapping
- Ribbon
- Extras
- Estimated price
- Availability
- Preparation time

Use appropriate photographic previews where available.

Do not claim a static photograph is an exact rendering of a
custom bouquet.

Label approximate previews as illustrative.

Where exact composition pricing cannot be determined, convert
the configuration into a quotation request.

## Option B: Florist's Choice

Allow customers to specify:

- Occasion
- Recipient
- Preferred colours
- Preferred flowers
- Flowers to avoid
- Budget
- Delivery date
- Special instructions
- Optional reference image

Create a custom-order request.

The florist can review the request and provide a quotation.

The customer can accept or decline the quotation.

An accepted quotation follows the mandatory deposit workflow.

Do not charge customers for an unapproved quotation.

---

# 18. CART EXPERIENCE

Create a polished cart drawer and a dedicated cart page.

Customers must be able to:

- Review products.
- Review customisations.
- Change quantities.
- Edit configurations.
- Remove products.
- Save products for later.
- View subtotal.
- Apply valid promotional codes.
- View estimated delivery charges.
- See the required initial payment.
- Continue shopping.
- Proceed to checkout.

Treat two differently customised versions of the same product
as distinct cart items.

Revalidate all products, extras, inventory and pricing before
checkout.

Show understandable warnings when a product becomes unavailable
or a price changes.

Do not silently change the agreed order value.

Persist the non-sensitive cart between sessions.

Avoid unnecessarily storing personal greeting card content in
long-lived browser storage.

---

# 19. CHECKOUT EXPERIENCE

Implement guest checkout as the default.

Account creation must remain optional.

Use a short, progressive checkout experience.

Suggested steps:

1. Contact information
2. Delivery or collection
3. Order review
4. Payment
5. Confirmation

## Purchaser information

- Full name
- Telephone number
- WhatsApp number
- Email address where required

Support international purchaser telephone numbers.

## Recipient information

- Recipient name
- Recipient telephone number
- Recipient address
- Community or area
- Nearest landmark
- Optional location pin
- Delivery instructions

Allow the purchaser and recipient to be different people.

## Delivery options

- Collection from shop
- Scheduled delivery
- Same-day delivery when enabled
- Express delivery when enabled

Delivery availability must consider:

- Business opening hours
- Configured delivery zones
- Delivery date
- Cut-off times
- Product preparation times
- Daily capacity
- Blackout dates
- Temporarily unavailable delivery services

Use Africa/Freetown for business scheduling.

Ensure date calculations remain correct for customers purchasing
from other time zones.

## Delivery fees

Allow the owner to configure delivery zones.

Use fictional demonstration charges.

Possible demonstration areas:

- IMATT
- Hill Station
- Aberdeen
- Lumley
- Wilkinson Road
- Congo Cross
- Central Freetown
- Regent
- Juba
- Goderich

Do not present unverified areas as confirmed delivery coverage.

## Final review

Display:

- Products
- Variations
- Extras
- Greeting card preview
- Delivery or collection details
- Merchandise subtotal
- Discounts
- Delivery charges
- Total order value
- Minimum required payment
- Selected payment amount
- Outstanding balance
- Applicable cancellation terms

Require explicit acceptance of the applicable order terms.

---

# 20. MANDATORY INITIAL PAYMENT AND DEPOSIT SYSTEM

THIS IS A CRITICAL BUSINESS REQUIREMENT.

Customers must make a minimum initial payment before an order
can be confirmed.

The minimum percentage must be configurable by an authorised
administrator through the administration dashboard.

Do not hardcode the deposit percentage into frontend components.

The initial demonstration default is 50%.

Customers must be allowed to pay the full amount.

Customers may pay more than the minimum deposit when that option
is enabled.

An order with insufficient payment must never be confirmed or
moved into preparation.

## 20.1 Payment configuration

Implement a payment configuration interface at:

/admin/settings/payments

Configuration should support:

- Default deposit percentage
- Full payment availability
- Custom initial amount availability
- Minimum deposit amount
- Product-specific deposit rules
- Category-specific deposit rules
- Custom bouquet deposit percentage
- Same-day delivery deposit percentage
- Delivery fee upfront requirement
- Balance payment deadline
- Payment session expiry
- Balance payment reminders
- Balance settlement before dispatch
- Balance collection at pickup
- Refund policy configuration

The default mandatory deposit percentage must be greater than
zero and no greater than 100%.

A percentage of 100% represents mandatory full payment.

Do not permit an ordinary administrative action to bypass the
mandatory initial payment requirement.

Initial demo configuration:

- Default deposit: 50%
- Custom bouquet deposit: 70%
- Same-day orders: 100%
- Delivery fee upfront: enabled
- Full payment option: enabled
- Pay above minimum: enabled
- Payment expiry: 30 minutes
- Balance required before dispatch: enabled
- Outstanding balance at pickup: enabled

These are configurable demo assumptions.

## 20.2 Deposit calculation rules

Use integer monetary amounts in minor units.

Use exact integer or decimal-safe calculations.

Do not use floating-point arithmetic for authoritative financial
calculations.

Store the currency as SLE.

Display monetary amounts using NLe formatting.

Define whether each charge is deposit-eligible or required
upfront.

Calculate deposits on the eligible merchandise amount after
applicable discounts.

If delivery fees are required upfront, collect the complete
delivery fee in addition to the merchandise deposit.

If multiple percentage rules apply, use a clearly documented
deterministic policy.

For the initial implementation:

- Apply the highest applicable percentage to each eligible line.
- Calculate line-level required deposits.
- Round required deposits upward to the nearest minor unit.
- Add charges required in full upfront.
- Apply any configured minimum payment floor.
- Never exceed the total payable amount.
- Subtract previously verified qualifying payments when
  calculating the amount still required.

Store an immutable snapshot of the applied payment policy
against each order.

Changing the global deposit percentage must affect new orders
only.

Do not retroactively change existing order obligations.

## 20.3 Required example

Merchandise:

Pure Affection Classic: NLe 550
Chocolates: NLe 150
Greeting card: NLe 0

Merchandise subtotal: NLe 700
Delivery fee: NLe 50
Order total: NLe 750

Deposit percentage: 50%

Required merchandise deposit: NLe 350
Delivery fee upfront: NLe 50

Minimum initial payment: NLe 400
Outstanding balance: NLe 350

If the customer chooses full payment:

Amount due now: NLe 750
Outstanding balance: NLe 0

If the customer chooses to pay NLe 500:

Amount due now: NLe 500
Outstanding balance: NLe 250

If the customer attempts to pay NLe 399:

Reject the requested initial amount with a clear validation
message.

## 20.4 Payment selection interface

Present the payment choices in a clear visual layout.

Example:

Pay in full
NLe 750 today

Pay a 50% deposit
NLe 400 today
NLe 350 remaining

Pay another amount
Minimum NLe 400
Maximum NLe 750

Display a transparent payment breakdown.

Example customer-facing copy:

"A minimum payment is required to secure your order. Your
remaining balance must be settled before delivery or according
to your selected collection terms."

Update the payment CTA dynamically.

Examples:

Pay NLe 400 securely
Pay NLe 750 securely

Show the full order value throughout the experience.

Do not hide the remaining balance.

---

# 21. MONIME PAYMENT INTEGRATION

Monime is the selected payment provider.

Create an integration boundary allowing the application to use:

- MockPaymentProvider
- MonimePaymentProvider

Before implementing the real provider:

1. Consult the current official Monime documentation.
2. Verify authentication requirements.
3. Verify supported checkout flows.
4. Verify supported payment channels.
5. Verify currency and amount representation.
6. Verify transaction reference requirements.
7. Verify webhook authentication.
8. Verify payment status retrieval.
9. Verify idempotency support.
10. Verify refund capabilities.
11. Verify sandbox or testing capabilities.
12. Verify current SDK availability.

Do not invent endpoints, event names, signature formats or
unsupported API capabilities.

Document findings inside:

docs/integrations/monime.md

Include documentation URLs and the dates reviewed.

Implement only confirmed provider behaviour.

Design the internal payment provider interface around required
application capabilities.

Possible operations:

- Create payment request
- Retrieve payment status
- Validate webhook
- Process payment event
- Reconcile payment
- Request refund where supported

The provider adapter must be server-side only.

Never expose Monime secret credentials through:

- Client-side code
- NEXT_PUBLIC environment variables
- Browser network responses
- Application logs
- Git history

## 21.1 Payment flow

1. Customer reviews order.
2. Server validates products and prices.
3. Server calculates the minimum payment.
4. Server validates the selected payment amount.
5. Server creates the pending order.
6. Server creates a payment attempt.
7. Payment provider initiates the supported checkout flow.
8. Customer completes payment.
9. Server verifies the payment using supported provider methods.
10. Server records the verified transaction.
11. Server recalculates the outstanding balance.
12. Server determines whether the deposit requirement is met.
13. Order becomes eligible for florist confirmation.
14. Customer receives an appropriate confirmation state.

A browser redirect must never be treated as conclusive payment
verification.

## 21.2 Payment methods

Prepare the experience for locally relevant payment methods.

Only display methods actually supported and enabled by the
configured merchant account.

Potential methods include:

- Orange Money
- Afrimoney
- Supported bank cards
- Other supported Monime payment channels

Do not collect mobile money PINs or card credentials directly
inside the application.

## 21.3 Payment integrity

Implement:

- Unique internal payment references
- Provider transaction references
- Idempotent payment processing
- Duplicate event prevention
- Payment amount verification
- Currency verification
- Order association verification
- Server-authoritative pricing
- Transactional database updates
- Concurrency-safe payment handling
- Payment reconciliation
- Payment event audit history
- Appropriate retry handling
- Safe failure states

Handle:

- Duplicate webhook delivery
- Out-of-order webhook delivery
- Delayed payment confirmation
- Payment cancellation
- Partial payment
- Underpayment
- Unexpected overpayment
- Payment success after order expiry
- Interrupted customer sessions
- Failed balance payments
- Provider downtime

A failed balance payment must never erase a successful initial
deposit.

Unexpected payment discrepancies must be flagged for review.

Never silently discard a verified payment.

## 21.4 Mock payment provider

Create a realistic branded payment demonstration interface.

The interface must clearly state:

"Demo payment — no real money will be charged."

Support:

- Successful deposit
- Successful full payment
- Failed payment
- Cancelled payment
- Pending payment
- Expired payment
- Successful balance payment
- Delayed confirmation
- Duplicate event simulation
- Refund simulation

The mock provider must exercise the same core business logic as
the live provider.

Do not bypass deposit calculations simply because the application
is running in demo mode.

Ensure simulation endpoints and controls cannot be enabled in
production.

---

# 22. ORDER MANAGEMENT

Implement an explicit order state machine.

Suggested order statuses:

DRAFT
AWAITING_PAYMENT
AWAITING_CONFIRMATION
CONFIRMED
PREPARING
READY_FOR_PICKUP
READY_FOR_DISPATCH
OUT_FOR_DELIVERY
DELIVERED
COLLECTED
COMPLETED
DECLINED
CANCELLED
EXPIRED

Model order state separately from payment state.

Suggested aggregate payment statuses:

UNPAID
PENDING
PARTIALLY_PAID
DEPOSIT_PAID
FULLY_PAID
REFUND_PENDING
PARTIALLY_REFUNDED
REFUNDED

Individual payment attempts should separately support:

CREATED
PENDING
SUCCEEDED
FAILED
CANCELLED
EXPIRED

## Order transition requirements

An order must not enter AWAITING_CONFIRMATION until the required
initial payment has been successfully verified.

An order must not be confirmed when payment is below the
minimum required amount.

An order must not enter PREPARING until it has been confirmed.

A delivery order must not be dispatched while an outstanding
balance remains when full settlement is required.

A pickup order may be prepared and marked ready after a valid
deposit.

An eligible pickup order must have its remaining balance
settled before it is handed over and marked collected.

A customer must not be able to manipulate order statuses.

A declined paid order must enter an appropriate refund review
workflow.

A cancelled order must preserve its financial history.

Use database transactions and server-side validation to enforce
these transitions.

Do not rely on disabled frontend buttons as the sole enforcement
mechanism.

---

# 23. CUSTOMER ORDER TRACKING

Implement a clear, mobile-friendly order tracking experience.

Customers should be able to access their order securely without
creating an account.

Use high-entropy, non-guessable guest access tokens with
appropriate expiry or revocation mechanisms.

Order references alone must not grant access to sensitive
order information.

Do not publicly expose recipient details or personal messages.

Suggested tracking stages:

- Payment received
- Awaiting confirmation
- Order confirmed
- Being arranged
- Ready for collection or dispatch
- Out for delivery
- Delivered or collected

Adapt the timeline to collection and delivery orders.

Display:

- Order reference
- Order summary
- Product photograph
- Order total
- Amount paid
- Outstanding balance
- Payment due date
- Estimated fulfilment date
- Current order status
- Status history
- Contact florist action

If a balance remains, show:

Pay Remaining Balance

This should initiate a new payment attempt associated with the
existing order.

Do not create a duplicate order.

Allow the florist to upload a photograph of the completed
arrangement for the purchaser.

Restrict access to authorised viewers.

---

# 24. ADMINISTRATION DASHBOARD

Create an elegant, efficient and responsive business management
interface.

Use the approved dashboard mockup as visual inspiration.

The administration area should emphasise operational clarity.

Use a compact header and restrained floral branding.

Avoid oversized decorative photography that reduces usable
workspace.

## 24.1 Overview

Include:

- Today's new orders
- Orders awaiting initial payment
- Orders awaiting confirmation
- Orders in preparation
- Orders ready for delivery
- Today's collected payments
- Outstanding balances
- Upcoming scheduled orders
- Low-stock alerts
- Recent orders
- Sales trends
- Popular arrangements

All statistics must derive from actual application data.

Do not hardcode dashboard totals.

Clearly distinguish:

- Order value
- Payments received
- Outstanding balances
- Refunds
- Net collections

Avoid treating unpaid order totals as collected revenue.

## 24.2 Order management

The owner must be able to:

- Search orders
- Filter by status
- Filter by payment status
- Filter by fulfilment date
- Filter by delivery method
- View complete order details
- Review customer information
- Review customisations
- Review greeting card content
- Confirm eligible orders
- Decline orders with a reason
- Update preparation status
- Mark orders ready
- Upload completed bouquet photographs
- Record dispatch
- Record collection
- Request outstanding balances
- View payment history
- Review refund requests
- Print an order summary

Include a chronological activity timeline for every order.

## 24.3 Product management

Support:

- Create
- Read
- Update
- Archive
- Duplicate
- Publish
- Unpublish
- Feature
- Temporarily disable

Allow:

- Multiple product photographs
- Product variations
- Pricing
- Stock
- Flower composition
- Wrapping selections
- Optional extras
- Occasion associations
- Lead times
- Product-specific deposit policies

Do not permanently delete products referenced by existing orders.

## 24.4 Inventory management

Support a practical florist inventory model.

Possible inventory items:

- Red roses
- Pink roses
- Ivory roses
- Lilies
- Baby's breath
- Wrapping paper
- Ribbons
- Chocolates
- Greeting cards

Track:

- Quantity available
- Quantity reserved
- Quantity committed
- Low-stock threshold
- Unit of measurement
- Availability
- Adjustments
- Spoilage where applicable

Support temporary inventory reservations for pending payments.

Release expired unpaid reservations safely.

Prevent overselling during concurrent checkouts.

Where a florist prefers manual stock management, provide an
availability-only mode.

## 24.5 Payment management

Display:

- Order reference
- Payment reference
- Payment type
- Required initial payment
- Amount received
- Remaining balance
- Provider
- Transaction status
- Payment date
- Refund history

Support:

- Deposit payments
- Additional payments
- Final balance payments
- Authorised offline balance recording
- Refund review
- Payment reconciliation

Offline payments must require appropriate permissions,
an explanation and an audit record.

Do not allow an offline payment to be silently recorded as a
Monime transaction.

## 24.6 Delivery management

Configure:

- Delivery areas
- Delivery charges
- Same-day availability
- Express delivery
- Collection availability
- Time slots
- Capacity limits
- Business hours
- Blackout dates
- Delivery lead times

## 24.7 Review management

Allow completed-order customers to submit reviews.

Support:

- Star rating
- Written feedback
- Optional image
- Display name preference
- Moderation
- Approval
- Rejection
- Owner response

Prevent multiple uncontrolled reviews from a single completed
order.

## 24.8 Settings

Include:

- Business profile
- Contact details
- Opening hours
- Payment settings
- Deposit settings
- Delivery settings
- Product personalisation settings
- Notification settings
- Appearance settings
- Announcement management
- Seasonal promotion settings
- Temporary shop closure

Changes must persist.

Appropriate changes must be reflected in the storefront.

---

# 25. EDUCATIONAL CONTENT

Create a dedicated Flower Guide and Flower Journal.

## Flower Guide

Each flower profile should support:

- Name
- Photograph
- Description
- Common symbolic associations
- Suitable occasions
- Available colours
- Care information
- Related products

Initial examples:

- Roses
- Lilies
- Baby's breath
- Sunflowers
- Orchids

Distinguish educational flower profiles from products available
for purchase.

Avoid treating symbolic meanings as universally applicable.

## Flower Journal

Create at least five meaningful original articles.

Suggested titles:

1. How to Choose Birthday Flowers for Someone Special
2. Understanding the Meaning of Rose Colours
3. How to Make Your Fresh Flowers Last Longer
4. How to Send Flowers to Someone in Freetown from Abroad
5. What to Write in a Personalised Flower Card

Each article should have:

- Title
- Slug
- Excerpt
- Featured image
- Body
- Related products
- SEO title
- Meta description
- Image alt text
- Publication status

Do not generate empty articles or lorem ipsum content.

Implement simple administration controls for managing articles.

---

# 26. WHATSAPP AND COMMUNICATION

Include a configurable WhatsApp integration.

For the initial MVP, support user-initiated WhatsApp links.

Allow customers to generate a structured enquiry containing
non-sensitive order information.

Example:

Hello Mels’ Florist,

I would like to enquire about the following arrangement.

Bouquet: Pure Affection
Size: Classic
Wrapping: Blush
Extras: Chocolates
Preferred date: Selected customer date
Estimated total: NLe 700

Please confirm availability.

Do not automatically transmit private messages, recipient
addresses or payment credentials through URL parameters.

Do not send real messages during automated testing.

In demo mode, use a message preview where appropriate.

Prepare interfaces for future:

- WhatsApp Business API
- Email notifications
- SMS notifications
- Payment reminders
- Order updates
- Review invitations
- Occasion reminders

Notifications must respect customer communication preferences.

---

# 27. DATABASE ARCHITECTURE

Create a properly normalised relational data model.

Use appropriate primary keys, foreign keys, unique constraints,
check constraints, timestamps and indexes.

Consider the following domain entities.

## Identity

- Users
- Profiles
- Staff
- Roles
- Permissions
- Customer profiles
- Customer addresses

## Catalogue

- Products
- Product images
- Product variants
- Categories
- Occasions
- Flowers
- Colours
- Wrapping options
- Ribbon options
- Extras
- Product-extra relationships
- Product-flower relationships
- Product-occasion relationships

## Commerce

- Carts
- Cart items
- Orders
- Order items
- Order item customisations
- Order item extras
- Greeting cards
- Order status history
- Custom bouquet requests
- Quotations
- Quotation items

## Payments

- Payment policies
- Payment policy versions
- Order payment snapshots
- Payment attempts
- Payment transactions
- Payment events
- Refunds
- Reconciliation records

## Operations

- Inventory items
- Inventory movements
- Inventory reservations
- Delivery zones
- Delivery slots
- Business hours
- Blackout dates
- Deliveries

## Content

- Articles
- Flower profiles
- Reviews
- Promotions
- Banners
- Announcements
- Business settings

## Governance

- Audit logs
- Notification records
- Communication preferences

Avoid speculative database complexity.

Implement entities required by the current MVP and document
future extensions separately.

Store immutable order snapshots for:

- Product names
- Variant descriptions
- Unit prices
- Extras
- Discounts
- Applicable delivery charges
- Deposit policy
- Customer-selected configuration

Historical orders must retain their original financial and
product information after catalogue changes.

Create appropriate migrations and deterministic seed scripts.

Document the database model inside:

docs/architecture/database-schema.md

Include an entity relationship diagram using Mermaid.

---

# 28. AUTHENTICATION AND SECURITY

Implement secure authentication and authorisation.

Use Supabase Auth for the production integration path.

Support roles such as:

- Owner
- Administrator
- Staff
- Customer
- Guest

Enforce least privilege.

Administrative actions must be protected on the server.

Implement appropriate resource ownership checks.

A logged-in customer must never be able to access another
customer's order, address, greeting card or payment details.

Guest tracking tokens must only grant access to their associated
order.

Implement:

- Server-side validation
- Appropriate Row Level Security policies
- Secure session handling
- Secure cookie configuration
- CSRF protection where applicable
- Rate limiting for sensitive public operations
- Input sanitisation
- Output encoding
- File upload restrictions
- Appropriate security headers
- Sensitive data redaction
- Audit logging
- Secure environment variable management

Do not expose database service credentials to the client.

Do not expose financial or customer information through logs.

Validate uploaded files based on supported formats, size and
actual content.

Do not expose private customer reference images through
unrestricted public storage.

In demonstration mode:

- Provide an explicitly labelled demo owner access mechanism.
- Use fictional credentials and records.
- Keep demo access isolated from any live environment.
- Do not ship hardcoded production administrator credentials.
- Ensure demo-only controls are unavailable in live mode.

Document the security architecture and production readiness
requirements.

---

# 29. RESPONSIVE DESIGN

The entire application must be mobile-first.

Design and test at minimum:

320px
360px
375px
390px
414px
430px
768px
1024px
1280px
1440px
1920px

Prioritise real-world smartphone usability.

Implement:

- Accessible mobile navigation
- Touch-friendly controls
- Mobile filter sheets
- Sticky checkout actions
- Responsive image galleries
- Mobile-friendly forms
- Appropriate input keyboard types
- Safe-area inset support
- Responsive administration tables
- Mobile order management
- Compact dashboard summaries
- No horizontal page overflow

Prefer mobile cards or simplified lists for complex dashboard
tables.

Do not simply shrink desktop tables into unreadable mobile
layouts.

Ensure modal dialogs remain usable when the mobile keyboard
is displayed.

Avoid stacking multiple fixed elements on top of each other.

Mobile navigation should provide quick access to:

- Home
- Shop
- Create
- Favourites
- Bag

Provide contextual access to tracking and customer account.

Review whether the navigation should be hidden or simplified
during checkout to reduce distractions.

---

# 30. ANIMATION AND MICRO-INTERACTIONS

Use restrained, purposeful animations.

Examples:

- Gentle hero content entrance
- Subtle image reveals
- Product image crossfades
- Favourite heart feedback
- Cart quantity updates
- Product option selection transitions
- Live greeting card preview
- Flower finder step transitions
- Smooth drawer opening and closing
- Order confirmation floral illustration
- Status timeline progression

Suggested interaction durations:

150ms–250ms for standard controls.

300ms–500ms for editorial transitions.

Avoid excessive animation.

Do not implement:

- Cursor-following effects
- Continuous falling petals
- Unnecessary parallax
- Scroll hijacking
- Excessive bouncing
- Long loading animations
- Animations that block purchasing

Respect prefers-reduced-motion.

The experience must remain functional when motion is disabled.

---

# 31. ACCESSIBILITY

Target WCAG 2.2 AA accessibility.

Implement:

- Semantic HTML
- Logical heading hierarchy
- Keyboard navigation
- Visible focus indicators
- Accessible dialogs
- Accessible form labels
- Screen reader-compatible error messages
- Appropriate contrast
- Descriptive image alt text
- Accessible product option selectors
- Accessible quantity controls
- Accessible dynamic price announcements
- Reduced-motion support

Aim for touch controls of at least 44px where practical.

Do not rely solely on colour to communicate selection,
availability, success or failure.

Validate accessibility using automated tooling and manual
keyboard checks.

---

# 32. PERFORMANCE

Optimise for customers using mobile data and slower connections.

Implement:

- Responsive image delivery
- Image compression
- Appropriate image format selection
- Font optimisation
- Route-level code splitting
- Lazy loading
- Efficient database queries
- Necessary caching
- Appropriate cache invalidation
- Minimal unnecessary client JavaScript
- Server-rendered catalogue content
- Meaningful skeleton states
- Error boundaries
- Loading states

Avoid:

- Excessively large hero assets
- Unoptimised screenshots
- Heavy background video
- Unnecessary third-party scripts
- Loading entire product catalogues into the browser
- Layout shifts
- Blocking non-critical resources

Use performance measurements against production builds.

Suggested targets:

- Lighthouse Performance: 90+
- Accessibility: 95+
- Best Practices: 95+
- SEO: 95+
- Largest Contentful Paint: 2.5 seconds or better
- Cumulative Layout Shift: 0.1 or better
- Interaction to Next Paint: 200ms or better where measurable

Report actual measurements and testing conditions.

Do not claim targets were achieved without measurements.

---

# 33. SEO AND DISCOVERABILITY

Prepare the website for local and organic search visibility.

Implement:

- Per-page metadata
- Product metadata
- Canonical URLs
- Open Graph images
- Social sharing metadata
- Structured breadcrumbs
- Product structured data where accurate
- Florist or LocalBusiness structured data where appropriate
- XML sitemap
- Robots configuration
- Semantic heading structure
- Descriptive image alt text
- Human-readable URLs

Consider relevant search themes:

- Flower delivery in Freetown
- Florist in Freetown
- Birthday flowers in Sierra Leone
- Rose bouquets in Freetown
- Anniversary flowers in Freetown
- Send flowers to Sierra Leone
- Flower gifts in Freetown
- Personalised bouquets Sierra Leone

Use natural language.

Avoid keyword stuffing.

Do not publish unverified business claims or fake review
structured data.

The private demo environment must remain excluded from search
indexing.

Enable public indexing only when authorised for production.

---

# 34. TESTING REQUIREMENTS

Testing is a mandatory part of implementation.

Use Vitest for business logic and appropriate integration tests.

Use Playwright for end-to-end browser workflows.

Implement tests covering at minimum:

## Product and pricing

- Product variation pricing
- Extra service pricing
- Quantity changes
- Discount calculations
- Delivery charges
- Unavailable products
- Invalid configurations
- Server-side repricing

## Deposit calculations

- Default 50% deposit
- Configurable 30% deposit
- Mandatory 100% payment
- Custom bouquet 70% deposit
- Product-specific deposit rules
- Mixed deposit policies
- Full upfront delivery fees
- Deposit-inclusive delivery configuration
- Minimum deposit floor
- Fractional rounding
- Discounts
- Previously received payment
- Underpayment rejection
- Overpayment prevention
- Zero-value order handling
- Policy changes after order creation

## Payment processing

- Successful initial deposit
- Successful full payment
- Successful balance payment
- Failed payment
- Cancelled payment
- Pending payment
- Delayed confirmation
- Duplicate payment event
- Out-of-order event
- Payment after expiry
- Invalid currency
- Incorrect amount
- Refund simulation
- Payment reconciliation

## Orders

- Prevent confirmation without deposit.
- Prevent preparation without confirmation.
- Prevent dispatch with an outstanding balance where required.
- Prevent unpaid collection.
- Preserve successful deposits after failed balance payments.
- Preserve historical pricing.
- Release expired inventory reservations.
- Prevent concurrent overselling.

## Authorisation

- Unauthenticated administrative access is rejected.
- Customer access is restricted to owned resources.
- Guest order access requires valid authorisation.
- Staff permissions are enforced.
- Payment configuration is restricted.
- Sensitive customer information is protected.
- Demo-only payment controls are unavailable in live mode.

## End-to-end journeys

1. Browse products and complete a deposit order.
2. Complete a full payment order.
3. Customise a bouquet and add extras.
4. Complete the flower finder.
5. Submit a custom quotation request.
6. Accept a quotation and pay a deposit.
7. Confirm an eligible order as administrator.
8. Update preparation status.
9. Track the order as customer.
10. Pay an outstanding balance.
11. Complete delivery.
12. Submit a review.
13. Change the deposit percentage as administrator.
14. Confirm that existing orders retain their original policy.
15. Disable a product and verify storefront behaviour.

Target strong meaningful coverage.

Target at least:

- 90% line coverage for financial and order domain logic.
- 90% branch coverage for critical deposit calculations.
- 80% meaningful coverage for remaining tested business logic.

Avoid meaningless tests written solely to increase percentages.

Do not disable failing tests to achieve a passing result.

---

# 35. VISUAL QUALITY ASSURANCE

This is a critical requirement.

Do not consider implementation complete simply because the
application compiles.

Start the application and inspect it through a browser using
Playwright or available browser automation.

Capture screenshots at:

- Mobile 390px
- Tablet 768px
- Desktop 1440px

Capture screenshots of:

- Homepage
- Shop catalogue
- Product details
- Flower finder
- Bouquet builder
- Cart
- Checkout
- Payment selection
- Deposit confirmation
- Order tracking
- Admin dashboard
- Order management
- Payment configuration

Save visual verification evidence in:

docs/testing/screenshots/

Compare the rendered application against the approved design
mockups.

Assess:

- Overall composition
- Typography
- Image quality
- Brand consistency
- Spacing
- Alignment
- Button sizes
- Text wrapping
- Image cropping
- Overflow
- Navigation
- Responsive behaviour
- Modal behaviour
- Sticky elements
- Loading states
- Empty states
- Mobile keyboard usability

Correct issues and repeat verification.

The rendered application must demonstrate the visual intent of
the reference designs.

Do not settle for a technically functional interface that
visually resembles an unfinished component library.

---

# 36. DEMONSTRATION DATA

Create a deterministic seed system that allows a convincing
presentation without manual preparation.

Include:

- At least 12 products
- At least 8 occasions
- Multiple flower types
- Multiple bouquet sizes
- At least 5 optional extras
- Multiple wrapping colours
- Multiple ribbon colours
- At least 5 educational articles
- At least 15 fictional customers
- At least 30 demonstration orders
- Different payment scenarios
- Different fulfilment statuses
- Different delivery areas
- Low-stock inventory examples
- Pending custom quotations
- Outstanding balance scenarios
- Illustrative reviews

Create the following specific demonstration scenario.

Order reference:
MF-1024

Customer:
K. Sesay

Recipient:
Mariama

Bouquet:
Pure Affection

Size:
Classic

Bouquet price:
NLe 550

Extras:
Chocolates, NLe 150

Greeting card:
Free

Message:
Happy birthday, Mariama! Love, K.

Fulfilment:
Collection

Pickup:
3:00 PM

Order total:
NLe 700

Deposit:
50%

Amount paid:
NLe 350

Outstanding balance:
NLe 350

Payment status:
DEPOSIT_PAID

Order status:
PREPARING

Ensure the order is visible consistently across the dashboard,
order details, payment management and customer tracking screens.

Use safe fictional contact details.

Do not populate the demonstration database with real customer
information.

Implement a safe demo reset command.

Example:

pnpm demo:reset

Ensure this command cannot execute against a production database.

---

# 37. REQUIRED DOCUMENTATION

Maintain the existing documentation structure.

Populate relevant documents as implementation progresses.

Required documentation includes:

- README.md
- CLAUDE.md
- CHANGELOG.md
- Product requirements
- MVP scope
- Business rules
- User stories
- Acceptance criteria
- Design system
- Asset inventory
- Application architecture
- Database schema
- Payment architecture
- Deposit policy
- Order lifecycle
- Monime integration
- Security requirements
- Testing strategy
- Development setup
- Environment variables
- Deployment guide
- Production readiness checklist
- Known limitations
- Demonstration guide
- Future roadmap

Create:

docs/development/progress.md

Maintain a checklist containing:

- Completed tasks
- In-progress tasks
- Pending tasks
- Decisions made
- Known issues
- Technical dependencies
- Verification results
- Next implementation steps

Create:

docs/development/demo-guide.md

Provide a complete script for presenting the application to
the florist.

Include customer and administrator workflows.

Document all demonstration credentials securely and ensure they
are clearly restricted to demo mode.

---

# 38. CLAUDE.MD REQUIREMENTS

Create or populate the root CLAUDE.md file.

This file should preserve project instructions across future
development sessions.

Include:

- Product purpose
- Business context
- Technology stack
- Project architecture
- Design system
- Development commands
- Folder conventions
- TypeScript standards
- Payment integrity requirements
- Mandatory deposit policy
- Monime integration boundaries
- Authentication rules
- Security expectations
- Testing requirements
- Design reference locations
- Image preparation rules
- Documentation expectations
- Demo environment restrictions
- Definition of done

Keep CLAUDE.md concise enough to be useful.

Reference detailed documentation files instead of duplicating
the entire implementation specification.

Never store secrets in CLAUDE.md.

---

# 39. DEVELOPMENT WORKFLOW AND GIT

Inspect the current Git status before making changes.

Use the existing development branch as the integration base
where appropriate.

Create a dedicated implementation branch:

feature/mels-florist-mvp

Preserve unrelated work.

Use meaningful conventional commits.

Examples:

chore: configure Next.js application and development tooling

feat: implement floral design system and responsive navigation

feat: implement product catalogue and personalisation

feat: introduce configurable payment deposit engine

feat: implement mock Monime payment provider

feat: connect customer orders to florist dashboard

test: cover payment and order lifecycle transitions

docs: document demonstration and production setup

Do not push to a remote repository without authorisation.

Do not deploy to production.

Do not create paid external infrastructure.

Do not delete or replace user-owned reference images.

Do not commit secrets.

Run appropriate quality checks before committing completed
milestones.

---

# 40. REQUIRED PACKAGE SCRIPTS

Provide consistent scripts where appropriate.

pnpm dev

pnpm build

pnpm start

pnpm lint

pnpm typecheck

pnpm format

pnpm format:check

pnpm test

pnpm test:coverage

pnpm test:integration

pnpm test:e2e

pnpm test:accessibility

pnpm db:generate

pnpm db:migrate

pnpm db:seed

pnpm demo:reset

pnpm images:prepare

pnpm check

Ensure scripts are functional and documented.

The pnpm check command should run the standard non-destructive
quality checks.

Ensure the development setup can be reproduced from the
documentation.

---

# 41. IMPLEMENTATION PHASES

Work through the following phases in sequence.

Maintain an implementation plan and update progress after every
phase.

## PHASE 0 — Discovery and planning

- Inspect project structure.
- Inspect original photographs.
- Inspect design references.
- Review relevant documentation.
- Identify implementation constraints.
- Create asset inventory.
- Document architecture decisions.
- Prepare implementation plan.
- Populate CLAUDE.md.

## PHASE 1 — Foundation

- Initialise Next.js.
- Configure TypeScript.
- Configure Tailwind.
- Configure linting and formatting.
- Establish design tokens.
- Configure typography.
- Prepare imagery.
- Create shared UI components.
- Establish application layouts.
- Configure testing infrastructure.

## PHASE 2 — Homepage

- Implement responsive navigation.
- Implement hero.
- Implement occasion browsing.
- Implement featured products.
- Implement custom bouquet promotion.
- Implement flower finder promotion.
- Implement Flower Journal preview.
- Implement contact section.
- Implement footer.
- Verify desktop and mobile appearance.

## PHASE 3 — Catalogue

- Create product data model.
- Create product data.
- Implement catalogue.
- Implement filters.
- Implement search.
- Implement product details.
- Implement variations.
- Implement extras.
- Implement greeting card.
- Implement favourites.
- Implement cart.

## PHASE 4 — Interactive experiences

- Implement flower finder.
- Implement recommendation engine.
- Implement bouquet builder.
- Implement custom quotation workflow.
- Verify pricing calculations.

## PHASE 5 — Checkout

- Implement customer information.
- Implement recipient information.
- Implement delivery rules.
- Implement collection rules.
- Implement pricing engine.
- Implement deposit policy engine.
- Implement payment selection.
- Implement checkout validation.

## PHASE 6 — Payments and orders

- Implement local persistence.
- Implement order state machine.
- Implement payment provider abstraction.
- Implement mock Monime provider.
- Implement deposit payment.
- Implement balance payment.
- Implement payment history.
- Implement refund simulation.
- Implement order tracking.
- Implement payment integrity tests.

## PHASE 7 — Administration

- Implement demo authentication.
- Implement dashboard.
- Implement product management.
- Implement order management.
- Implement inventory.
- Implement customers.
- Implement payment management.
- Implement deposit configuration.
- Implement delivery configuration.
- Implement reporting.
- Implement audit logging.

## PHASE 8 — Content and engagement

- Implement Flower Guide.
- Implement Flower Journal.
- Implement reviews.
- Implement About page.
- Implement Contact page.
- Implement delivery information.
- Implement FAQ.
- Implement editable draft policies.
- Implement SEO foundations.

## PHASE 9 — Quality assurance

- Run linting.
- Run type checking.
- Run unit tests.
- Run integration tests.
- Run end-to-end tests.
- Run production build.
- Verify accessibility.
- Verify performance.
- Inspect responsive screenshots.
- Fix discovered issues.
- Confirm all critical user journeys.

## PHASE 10 — Presentation readiness

- Finalise seed data.
- Verify demonstration order MF-1024.
- Verify demo reset.
- Polish micro-interactions.
- Review copywriting.
- Remove unfinished placeholder content.
- Complete documentation.
- Prepare demonstration guide.
- Prepare deployment instructions.
- Document remaining production dependencies.

Do not stop after producing a plan.

Begin implementation after completing the initial planning
and inspection.

Continue through the phases autonomously.

Do not require approval between ordinary implementation phases.

If an external credential or production dependency is unavailable,
continue implementing all independent functionality using the
approved demonstration architecture.

Ask for clarification only when a material business decision,
destructive action, external authorisation or genuine technical
blocker requires it.

If context becomes limited, update the progress documentation
and preserve the exact continuation point.

---

# 42. MVP DEFINITION OF DONE

The MVP is complete only when the following conditions are met.

## Customer experience

- The homepage is polished and responsive.
- The catalogue is functional.
- Customers can filter and search.
- Product details are complete.
- Customers can personalise bouquets.
- Greeting card previews work.
- Flower recommendations work.
- Custom bouquet requests work.
- Cart persistence works.
- Guest checkout works.
- Delivery and collection work.
- Initial deposit payments can be simulated.
- Full payments can be simulated.
- Outstanding balances can be paid.
- Orders can be tracked.
- Eligible customers can submit reviews.

## Business experience

- The owner can access the dashboard.
- New customer orders appear in the dashboard.
- Products can be created and managed.
- Product changes affect the storefront.
- Extras can be configured.
- Deposit percentages can be configured.
- Existing payment policies remain preserved.
- Eligible orders can be confirmed.
- Invalid transitions are rejected.
- Inventory can be updated.
- Outstanding payments are visible.
- Payment history is accessible.
- Reports reflect actual application data.
- Educational content can be managed.

## Technical quality

- The production build passes.
- Type checking passes.
- Linting passes.
- Required automated tests pass.
- Major user journeys are verified.
- Critical payment rules are tested.
- Responsive layouts are verified.
- No major browser console errors remain.
- No exposed secrets exist.
- No broken primary navigation links remain.
- Documentation is complete.
- Demonstration data can be reset.
- The app runs without unnecessary paid services.

---

# 43. FINAL HANDOVER REPORT

At completion, produce a structured implementation report.

Include:

1. Executive summary.
2. Implemented features.
3. Final technology stack.
4. Application architecture.
5. Implemented routes.
6. Database structure.
7. Payment and deposit architecture.
8. Monime integration readiness.
9. Security implementation.
10. Testing results.
11. Coverage results.
12. Performance measurements.
13. Accessibility results.
14. Visual verification screenshots.
15. Local startup commands.
16. Demo access instructions.
17. Demo reset instructions.
18. Known limitations.
19. Outstanding production requirements.
20. Recommended next development phase.

Clearly distinguish:

- Fully implemented features
- Simulated integrations
- Production-ready components
- Components requiring external configuration
- Deferred functionality

Never report an untested feature as verified.

Never report a simulated integration as a live integration.

---

# 44. FINAL CREATIVE INSTRUCTION

The website should make a customer feel that considerable care
has gone into every detail.

The customer should be able to visit the website without knowing
anything about flowers and leave having selected a thoughtful,
personalised gift.

The florist should be able to open her dashboard on a smartphone,
see the day's orders, identify which customers have paid their
deposits and manage fulfilment with minimal effort.

The experience should feel personal, beautiful and practical.

Prioritise craftsmanship, usability, maintainability and business
value.

Use the supplied photographs and approved design mockups as
the foundation of the visual identity.

Treat the mandatory initial payment requirement as a core
business invariant.

Avoid unnecessary technical complexity.

Do not substitute high-quality visual implementation with generic
component defaults.

Do not stop at an attractive landing page.

Deliver a complete, connected, presentation-ready demonstration
of Mels’ Florist Enterprise.

---

# ADDENDUM — Session continuity instructions

Before beginning implementation, save this entire master
implementation prompt inside:

docs/requirements/master-implementation-prompt.md

Treat this document as the authoritative implementation
specification throughout the project.

Maintain a persistent implementation checklist in:

docs/development/progress.md

At the beginning of every subsequent development session,
review CLAUDE.md, the master implementation prompt and the
progress checklist before continuing development.

Ensure that context compression or session restarts do not
cause previously established requirements to be forgotten.

Implement the demonstration control panel as part of the
core MVP architecture.
