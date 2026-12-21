/**
 * Educational demonstration content. Flower meanings are described as common
 * associations, not universal truths. Articles are original.
 */
import { nle } from "@/lib/money";

/**
 * Mel's rose price list from December 2026, by number of stems (whole leones). A count between
 * two lines is priced at the next line up; see src/features/pricing/stems.ts.
 */
export const ROSE_PRICE_LIST: [stems: number, leones: number][] = [
  [1, 250],
  [2, 520],
  [3, 600],
  [4, 880],
  [5, 1000],
  [6, 1200],
  [7, 1400],
  [8, 1600],
  [9, 1800],
  [10, 2000],
  [12, 2300],
  [15, 3000],
  [18, 3500],
  [20, 3850],
  [22, 4300],
  [24, 4700],
  [30, 5800],
  [35, 6800],
  [40, 7800],
  [45, 8800],
  [50, 9900],
];

export const FLOWERS = [
  {
    slug: "roses",
    name: "Roses",
    image: "flowers/roses",
    summary: "The classic flower of affection, in a colour for almost every sentiment.",
    description:
      "Roses are the heart of most of our bouquets. They are long-stemmed, generously petalled and hold their shape well in the Freetown heat when kept cool and watered. Each colour tends to carry its own feeling, which is why a mixed rose bouquet can say several things at once.",
    meanings: [
      "Love and romance (red)",
      "Gratitude and admiration (pink)",
      "Sincerity and new beginnings (white and ivory)",
      "Friendship and joy (yellow)",
      "Enchantment (lavender)",
    ],
    suitableOccasions: [
      "Birthdays",
      "Anniversaries",
      "Love & Romance",
      "Appreciation",
      "Apologies",
    ],
    colours: ["Red", "Ivory", "Pink", "Lavender", "Yellow"],
    care: [
      "Trim 2 cm from each stem at an angle before placing in water.",
      "Remove leaves that sit below the waterline.",
      "Change the water every two days.",
      "Keep away from direct sun, fans and ripening fruit.",
    ],
    builderEnabled: true,
    pricePerStem: nle(250),
    stemPriceTiers: ROSE_PRICE_LIST.map(([stems, leones]) => ({ stems, price: nle(leones) })),
    builderVariants: [
      { slug: "red", name: "Red", hex: "#8E1127", inventorySku: "ROSE-RED" },
      { slug: "ivory", name: "Ivory", hex: "#F4ECD9", inventorySku: "ROSE-IVORY" },
      { slug: "pink", name: "Pink", hex: "#EC9DB1", inventorySku: "ROSE-PINK" },
      { slug: "lavender", name: "Lavender", hex: "#B79AC8", inventorySku: "ROSE-LAV" },
      { slug: "yellow", name: "Yellow", hex: "#F0CF6B", inventorySku: "ROSE-YEL" },
    ],
    maxStems: 24,
  },
  {
    slug: "lilies",
    name: "Lilies",
    image: "flowers/lilies",
    summary: "Elegant, fragrant blooms that open gradually over several days.",
    description:
      "White lilies arrive mostly in bud and open one by one, so a bouquet with lilies changes and grows more generous through the week. Their scent is rich and their shape sculptural, which makes them a natural partner for roses in larger arrangements.",
    meanings: [
      "Often associated with purity and renewal",
      "Frequently chosen to express sympathy and remembrance",
      "Also given to celebrate motherhood and new arrivals",
    ],
    suitableOccasions: ["Sympathy", "Congratulations", "Anniversaries", "Get Well Soon"],
    colours: ["White"],
    care: [
      "Gently remove the orange pollen anthers as blooms open — pollen can stain fabric.",
      "Lilies are toxic to cats; keep them out of reach of pets.",
      "Snip off faded blooms so the remaining buds open.",
    ],
    builderEnabled: true,
    pricePerStem: nle(250),
    stemPriceTiers: [],
    builderVariants: [{ slug: "white", name: "White", hex: "#F7F5EE", inventorySku: "LILY-WHT" }],
    maxStems: 8,
  },
  {
    slug: "babys-breath",
    name: "Baby’s breath",
    image: "flowers/babys-breath",
    summary: "Tiny white clouds that soften every bouquet.",
    description:
      "Baby’s breath (gypsophila) is the delicate white filler you will see in almost all of our arrangements. It adds lightness and volume, lets the roses stand out, and dries beautifully if you would like to keep a small memento.",
    meanings: [
      "Commonly linked with innocence and sincerity",
      "Often read as a symbol of lasting affection",
    ],
    suitableOccasions: ["Birthdays", "Love & Romance", "Congratulations", "Just Because"],
    colours: ["White"],
    care: [
      "Keep stems in clean, shallow water.",
      "To dry, hang a small bunch upside down in a cool, airy place for two weeks.",
    ],
    builderEnabled: true,
    pricePerStem: nle(200),
    stemPriceTiers: [],
    builderVariants: [{ slug: "white", name: "White", hex: "#FFFFFF", inventorySku: "GYP" }],
    maxStems: 4,
  },
  {
    slug: "chrysanthemums",
    name: "Chrysanthemums",
    image: "flowers/chrysanthemums",
    summary: "Full, long-lasting blooms that add texture and volume.",
    description:
      "Chrysanthemums, or mums, are generous, many-petalled flowers that last well in a vase. White mums are a mainstay of our sympathy and funeral pieces, and they bring softness and body to mixed bouquets alongside roses and lilies.",
    meanings: [
      "Often associated with loyalty and long life",
      "Frequently chosen in white for remembrance",
    ],
    suitableOccasions: ["Sympathy", "Get Well Soon", "Appreciation", "Just Because"],
    colours: ["White"],
    care: [
      "Trim the stems and remove leaves below the waterline.",
      "Change the water every two to three days.",
    ],
    builderEnabled: true,
    pricePerStem: nle(200),
    stemPriceTiers: [],
    builderVariants: [{ slug: "white", name: "White", hex: "#FAF8F2", inventorySku: "MUM-WHT" }],
    maxStems: 12,
  },
  {
    slug: "sunflowers",
    name: "Sunflowers",
    image: "flowers/sunflowers",
    summary: "Bold, cheerful and impossible to ignore.",
    description:
      "Sunflowers bring instant warmth. They are a popular request for graduations and get-well wishes. Availability is seasonal — ask us through a custom order and we will let you know what we can source.",
    meanings: [
      "Widely associated with happiness and optimism",
      "Often given to express admiration and loyalty",
    ],
    suitableOccasions: ["Graduation", "Get Well Soon", "Congratulations", "Birthdays"],
    colours: ["Yellow"],
    care: [
      "Sunflowers are thirsty — top up the vase daily.",
      "Support heavy heads with a tall vase.",
    ],
    builderEnabled: false,
    pricePerStem: 0,
    stemPriceTiers: [],
    builderVariants: [],
    maxStems: 0,
  },
  {
    slug: "orchids",
    name: "Orchids",
    image: "flowers/orchids",
    summary: "Refined, long-lasting and quietly luxurious.",
    description:
      "Orchids are prized for their graceful form and long vase life. They are not part of our everyday range, but can sometimes be arranged for special occasions through a custom order.",
    meanings: [
      "Frequently associated with refinement and strength",
      "Often chosen as a gesture of respect",
    ],
    suitableOccasions: ["Anniversaries", "Appreciation", "Congratulations"],
    colours: ["White", "Pink", "Purple"],
    care: [
      "Keep in bright, indirect light.",
      "Avoid over-watering; orchids prefer to dry slightly between waterings.",
    ],
    builderEnabled: false,
    pricePerStem: 0,
    stemPriceTiers: [],
    builderVariants: [],
    maxStems: 0,
  },
];

export const ARTICLES = [
  {
    slug: "how-to-choose-birthday-flowers",
    title: "How to Choose Birthday Flowers for Someone Special",
    image: "blog/birthday-flowers",
    imageAlt: "A pink and white rose bouquet wrapped in soft pink paper",
    excerpt: "Three simple questions that take the guesswork out of choosing a birthday bouquet.",
    related: ["blush-whisper", "pure-affection", "the-celebration"],
    readingMinutes: 3,
    body: `Choosing flowers for a birthday should feel like a pleasure, not a test. You do not need to know the name of a single flower. You only need to think about the person.

## Start with who they are

Picture how they dress and how they decorate their home. Someone who loves soft colours and quiet evenings will probably be delighted by pink and white roses. Someone who lights up a room may prefer something bolder: rich reds, or a generous mixed bouquet with lilies.

- **Soft and gentle:** pink, white and ivory roses with baby's breath.
- **Classic and elegant:** red and ivory roses together.
- **Bright and celebratory:** mixed colours with lilies.

## Think about your relationship

Red roses are strongly associated with romance, so they are a natural choice for a partner. For a mother, sister, friend or colleague, pink, white, yellow and mixed bouquets feel warm without being romantic. If you are unsure, a mixed bouquet is always a safe and joyful choice.

## Choose a size that suits the moment

A petite posy can be just as meaningful as a grand bouquet. Think about where the flowers will go: a desk at work suits something small, while a milestone birthday at home deserves something fuller. Adding chocolates or a balloon turns a simple bouquet into a complete gift.

## Do not forget the card

The message is often what people keep. A few honest words — a memory, a hope for the year ahead — matter more than a perfect sentence.

If you would still like a hand, our flower finder asks five quick questions and suggests bouquets to match.`,
  },
  {
    slug: "meaning-of-rose-colours",
    title: "Understanding the Meaning of Rose Colours",
    image: "blog/rose-colours",
    imageAlt: "Lavender, pink, red and white roses gathered in mauve wrap",
    excerpt: "What red, pink, white, yellow and lavender roses are commonly taken to mean.",
    related: ["the-scarlet-affair", "lavender-dreams", "forever-yours"],
    readingMinutes: 3,
    body: `People have attached meanings to rose colours for generations. These associations are traditions rather than rules, and they vary between cultures and families, but they are a helpful guide when you want your bouquet to say something particular.

## Red

Red roses are the best-known symbol of romantic love. A bouquet of all-red roses leaves little room for doubt, which makes it ideal for anniversaries and declarations — and something to think twice about for a colleague.

## Pink

Pink is often read as gratitude, admiration and gentle affection. Lighter pinks feel sweet and tender; deeper pinks express appreciation. Pink roses are among the most versatile choices for birthdays, thank-yous and Mother's Day.

## White and ivory

White roses are commonly associated with sincerity, respect and new beginnings. They are chosen for weddings and also for sympathy, where their calm presence is comforting. Paired with red, they suggest unity.

## Yellow

Yellow roses usually stand for friendship, joy and good wishes. They are a cheerful choice for graduations, get-well messages and congratulations.

## Lavender

Lavender roses are less common and are often said to express enchantment or admiration at first sight. They suit someone who appreciates the unusual.

## Mixing colours

A mixed bouquet lets you combine messages: red and white for devoted love, pink and white for heartfelt thanks, or every colour together simply for celebration. When in doubt, choose the colours the person loves to wear. That is rarely wrong.`,
  },
  {
    slug: "make-fresh-flowers-last-longer",
    title: "How to Make Your Fresh Flowers Last Longer",
    image: "blog/flower-care",
    imageAlt: "A mixed rose and lily bouquet beside a pair of florist scissors",
    excerpt: "Six small habits that can add days to the life of a bouquet in a warm climate.",
    related: ["the-celebration", "endless-devotion", "sweet-serenity"],
    readingMinutes: 3,
    body: `Fresh flowers are living things, and in Freetown's warmth a little care goes a long way. These simple steps help a bouquet stay beautiful for as long as possible.

## 1. Get them into water quickly

Unwrap the base, fill a clean vase with cool water and place the flowers in it as soon as you can. If the bouquet has travelled in the heat, this first drink matters most.

## 2. Trim the stems

Using sharp scissors or a knife, cut about two centimetres from the bottom of each stem at an angle. The fresh, slanted cut helps the stem take up water. Repeat every two or three days.

## 3. Remove leaves below the waterline

Leaves left under water rot quickly and feed bacteria, which shortens the life of every stem in the vase.

## 4. Change the water often

Replace the water every two days, rinsing the vase each time. Clean water is the single best thing you can do for cut flowers.

## 5. Choose a cool spot

Keep flowers out of direct sunlight and away from fans, air-conditioner vents, cookers and televisions. Keep them away from ripening fruit too: fruit gives off a gas that ages flowers.

## 6. Tidy as you go

Remove any bloom that has faded so the others keep their energy. With lilies, gently pinch off the pollen-covered anthers as each flower opens; this prevents stains and helps the bloom last.

With this routine roses commonly last five to seven days, and lilies continue opening for a week or more.`,
  },
  {
    slug: "send-flowers-to-freetown-from-abroad",
    title: "How to Send Flowers to Someone in Freetown from Abroad",
    image: "blog/send-from-abroad",
    imageAlt: "A bouquet of white, red and pink roses in white wrap",
    excerpt:
      "A practical guide for family and friends overseas who want to surprise someone at home.",
    related: ["pure-affection", "the-florists-choice", "forever-yours"],
    readingMinutes: 4,
    body: `Being far from home does not mean missing the moments that matter. If you live abroad and want to send flowers to someone in Freetown, a little preparation makes the surprise go smoothly.

## Have the recipient's details ready

Addresses in Freetown often rely on landmarks. Before you order, gather:

- the recipient's full name and a working phone number;
- the area or community, and the street if there is one;
- the nearest well-known landmark, such as a junction, school, church, mosque or shop;
- a time of day when someone is likely to be home.

The phone number is important. Our rider may need to call for directions.

## Mind the time difference

Freetown runs on Greenwich Mean Time all year. When you choose a delivery date, you are choosing a day in Freetown, not where you are. Order at least a day ahead where you can, especially for birthdays and anniversaries.

## Decide how much of a surprise it should be

During checkout you can ask us to contact you first with any questions rather than the recipient, to leave prices off the delivery, and to keep the card unsigned if you would like to stay anonymous a little longer.

## Paying from overseas

An initial payment secures the order, and you can choose to pay in full so nothing is left to settle on the day. Your order page shows exactly what has been paid and what remains.

## Follow the order

After paying you receive a private tracking link. It shows each stage — confirmed, being arranged, out for delivery, delivered — so you can be ready with your phone call the moment the flowers arrive.

## Write the card

Your words travel with the bouquet. Say the thing you would say if you were standing at the door.`,
  },
  {
    slug: "what-to-write-in-a-flower-card",
    title: "What to Write in a Personalised Flower Card",
    image: "blog/card-message",
    imageAlt: "An ivory and a pink rose wrapped in dusty pink paper",
    excerpt:
      "Stuck on the card? Simple openings and examples for birthdays, thank-yous, apologies and sympathy.",
    related: ["a-gentle-thought", "blush-whisper", "sweet-serenity"],
    readingMinutes: 3,
    body: `The card is the part of the gift people keep. It does not need to be long or poetic. It needs to sound like you.

## A simple formula

1. Say why you are sending flowers.
2. Add one personal detail.
3. Close warmly.

For example: "Happy birthday, Mariama! I still laugh about our trip to the beach. Here's to many more memories. Love, K."

## Birthdays

- "Happy birthday! May this year be as lovely as you are."
- "Another year more wonderful. Enjoy every moment of your day."

## Love and anniversaries

- "Every day with you is my favourite. Happy anniversary."
- "Just because I love you."

## Thank you

- "Thank you for everything you do. It never goes unnoticed."
- "Your kindness meant more than I can say."

## Apologies

Keep it honest and short. "I am sorry. I should have listened. Can we talk?" says more than a long explanation.

## Get well soon

- "Thinking of you and wishing you strength each day."
- "Rest well. We are all waiting to have you back."

## Sympathy

Simple is best. "With deepest sympathy. You and your family are in our thoughts." If you knew the person, a single fond memory is a great comfort.

## A few words in Krio

A familiar phrase can make a card feel like home: "Api batde!" for a birthday, "Tɛnki plɛnti" to say thank you, or "A lɛk yu" for someone you love.

## When you want to stay anonymous

You can leave the card unsigned, or sign with a hint. Just make sure we have your own contact details so we can reach you about the order.`,
  },
];

export const KRIO_NOTE =
  "Krio suggestions are offered as written; personal messages are never translated automatically.";
