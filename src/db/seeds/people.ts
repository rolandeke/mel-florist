/**
 * Fictional demonstration people. None of these are real customers; the
 * phone numbers use a non-existent operator prefix (+232 00) or reserved
 * drama ranges so they can never reach a real person.
 */
export const DEMO_ACCOUNTS = [
  { key: "owner", role: "owner", name: "Mel (demo owner)", email: "owner@demo.melsflorist.test" },
  { key: "staff", role: "staff", name: "Demo Florist", email: "staff@demo.melsflorist.test" },
  { key: "customer", role: "customer", name: "K. Sesay", email: "customer@demo.melsflorist.test" },
] as const;

/** Shared demo password, shown on the demo login screen. Never valid in live mode. */
export const DEMO_PASSWORD = "flowers-demo";

export const CUSTOMERS = [
  { name: "K. Sesay", phone: "+232 00 555 101", email: "customer@demo.melsflorist.test" },
  { name: "Aminata Kamara", phone: "+232 00 555 102", email: null },
  { name: "Mohamed Bangura", phone: "+232 00 555 103", email: null },
  { name: "Fatmata Koroma", phone: "+232 00 555 104", email: "fatmata@example.test" },
  { name: "Ibrahim Conteh", phone: "+232 00 555 105", email: null },
  { name: "Isatu Turay", phone: "+232 00 555 106", email: null },
  { name: "Abu Bakarr Jalloh", phone: "+232 00 555 107", email: null },
  { name: "Mariatu Mansaray", phone: "+232 00 555 108", email: "mariatu@example.test" },
  { name: "Samuel Cole", phone: "+232 00 555 109", email: null },
  { name: "Hawa Kargbo", phone: "+232 00 555 110", email: null },
  { name: "Alhaji Fofanah", phone: "+232 00 555 111", email: null },
  { name: "Zainab Bah", phone: "+232 00 555 112", email: "zainab@example.test" },
  { name: "Emmanuel Williams", phone: "+44 7700 900123", email: "emmanuel@example.test" },
  { name: "Adama Dumbuya", phone: "+1 202 555 0147", email: "adama@example.test" },
  { name: "Sorie Kanu", phone: "+232 00 555 115", email: null },
  { name: "Josephine Macauley", phone: "+232 00 555 116", email: null },
] as const;

export const ILLUSTRATIVE_REVIEWS = [
  {
    rating: 5,
    body: "The bouquet was even prettier than the photo and it was ready exactly when they said. My sister cried.",
  },
  {
    rating: 5,
    body: "I ordered from London for my mum’s birthday. I could follow every step and she called me the minute it arrived.",
  },
  {
    rating: 4,
    body: "Lovely fresh roses and a neat handwritten-style card. Collection was quick.",
  },
  {
    rating: 5,
    body: "Paying the deposit online and the rest at pickup was so easy. Beautiful wrapping too.",
  },
  {
    rating: 5,
    body: "They rang me, not my wife, when they had a question — the surprise stayed a surprise.",
  },
  { rating: 4, body: "Flowers lasted over a week with the care tips. Will order again." },
  { rating: 5, body: "Elegant, not overdone. Exactly the colours I asked for." },
  {
    rating: 5,
    body: "The chocolates and balloons made it a full gift. Delivery rider was polite and on time.",
  },
  {
    rating: 3,
    body: "Nice bouquet, though the lilies were still closed on the day. They opened beautifully later.",
  },
  { rating: 2, body: "Demo of a review awaiting moderation." },
] as const;
