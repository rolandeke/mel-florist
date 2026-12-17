/**
 * Static brand defaults. Editable business details live in the database
 * (settings table) and override these at runtime; these values are the
 * fallback and the seed source.
 */
export const siteConfig = {
  name: "Mels’ Florist Enterprise",
  shortName: "Mels’ Florist",
  tagline: "Say It Beautifully with Flowers",
  description:
    "Handcrafted bouquets, personalised gifts and flower delivery in Freetown, Sierra Leone.",
  address: {
    street: "Valley View Drive",
    landmark: "IMAT Junction",
    city: "Freetown",
    country: "Sierra Leone",
  },
  phoneDisplay: "+232 73 693255",
  phoneE164: "+23273693255",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "23273693255",
  timezone: "Africa/Freetown",
  currency: "SLE",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  directions: [
    "Go to the IMAT Junction.",
    "Look out for Pee’s Bakery at the junction.",
    "You will also see the NP Filling Station nearby.",
    "Turn right onto Valley View Drive and follow the blue sign.",
    "Continue a short distance to reach Mels’ Florist Enterprise.",
  ],
} as const;

/** Address-based directions link (no coordinates until the owner verifies them). */
export const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  "Valley View Drive, IMAT Junction, Freetown, Sierra Leone",
)}`;
