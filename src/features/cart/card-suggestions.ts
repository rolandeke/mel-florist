/** Message starters. Krio suggestions are offered as written — personal messages are never translated automatically. */
export const CARD_SUGGESTIONS: { lang: "English" | "Krio"; text: string }[] = [
  { lang: "English", text: "Happy birthday! Wishing you a year as lovely as you are." },
  { lang: "English", text: "Just because I love you." },
  { lang: "English", text: "Thank you for everything you do." },
  { lang: "English", text: "Congratulations — so proud of you!" },
  { lang: "English", text: "Thinking of you and wishing you well." },
  { lang: "English", text: "I am sorry. Can we talk?" },
  { lang: "Krio", text: "Api batde! Gɔd blɛs yu." },
  { lang: "Krio", text: "A lɛk yu bad." },
  { lang: "Krio", text: "Tɛnki plɛnti fɔ ɔltin." },
];

export const CARD_DESIGNS = [
  { value: "classic", label: "Classic ivory" },
  { value: "blush", label: "Blush" },
  { value: "botanical", label: "Botanical" },
] as const;
