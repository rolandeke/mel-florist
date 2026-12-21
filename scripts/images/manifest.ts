/**
 * Image preparation manifest.
 *
 * `reference` entries are cropped from the owner's original WhatsApp-status
 * screenshots (1290 × 2796). The photograph occupies roughly y = 540–2260 at
 * full width; each crop is a 4:5 window (1290 × 1612) positioned on the
 * bouquet. Originals are never modified and watermarks are never retouched.
 *
 * `illustrative` entries are AI-generated source files kept in
 * `assets/illustrative/` and resized only.
 */
export interface ReferenceJob {
  kind: "reference";
  source: string;
  out: string;
  crop: { left: number; top: number; width: number; height: number };
  rotate?: number;
  width: number;
}

export interface IllustrativeJob {
  kind: "illustrative";
  source: string;
  out: string;
  width: number;
  /** Optional centre-crop to this aspect ratio (w / h). */
  aspect?: number;
  position?: "centre" | "top" | "bottom" | "left" | "right";
}

export type ImageJob = ReferenceJob | IllustrativeJob;

const W = 1290;
const H45 = 1612;
const ref = (source: string, out: string, top: number, rotate?: number): ReferenceJob => ({
  kind: "reference",
  source,
  out,
  crop: { left: 0, top, width: W, height: H45 },
  rotate,
  width: 1200,
});

/** Detail crop from a real photograph (used where no illustrative image exists). */
const detail = (
  source: string,
  out: string,
  left: number,
  top: number,
  width: number,
  height: number,
  outWidth: number,
  rotate?: number,
): ReferenceJob => ({
  kind: "reference",
  source,
  out,
  crop: { left, top, width, height },
  rotate,
  width: outWidth,
});

const ill = (
  name: string,
  out: string,
  width: number,
  aspect?: number,
  position?: IllustrativeJob["position"],
): IllustrativeJob => ({ kind: "illustrative", source: name, out, width, aspect, position });

export const jobs: ImageJob[] = [
  ref("IMG_9463.PNG", "products/endless-devotion-1", 600),
  ref("IMG_9464.PNG", "products/endless-devotion-2", 648),
  ref("IMG_9465.PNG", "products/a-gentle-thought", 640),
  ref("IMG_9466.PNG", "products/the-celebration", 600),
  ref("IMG_9467.PNG", "products/pure-affection", 640),
  ref("IMG_9468.PNG", "products/the-scarlet-affair", 580),
  ref("IMG_9471.PNG", "products/lavender-dreams", 620, 180),
  ref("IMG_9472.PNG", "products/forever-yours", 648),
  ref("IMG_9473.PNG", "products/blush-whisper", 560),
  ref("IMG_9474.PNG", "products/sweet-serenity", 560),
  // Funeral tribute photos sent by the owner in December 2026 (810 × 1080 and 853 × 1080),
  // cropped to 4:5. The "@Mel's" mark on the second photo is kept.
  detail("funeral-casket-spray-1.png", "tributes/casket-spray-1", 0, 34, 810, 1012, 800),
  detail("funeral-casket-spray-2.png", "tributes/casket-spray-2", 0, 14, 853, 1066, 800),

  // Detail crops of real photographs. Illustrative jobs further down share
  // some of these output paths and take precedence when their source exists.
  detail("IMG_9468.PNG", "flowers/roses", 300, 1070, 700, 700, 900),
  detail("IMG_9474.PNG", "flowers/babys-breath", 570, 1590, 520, 520, 900),
  detail("IMG_9466.PNG", "flowers/lilies", 290, 870, 560, 560, 900),
  detail("IMG_9471.PNG", "blog/rose-colours", 100, 1275, 1080, 720, 1400, 180),
  detail("IMG_9473.PNG", "blog/birthday-flowers", 45, 940, 1200, 800, 1400),
  detail("IMG_9466.PNG", "blog/flower-care", 0, 580, 1290, 860, 1400),
  detail("IMG_9465.PNG", "blog/card-message", 45, 960, 1200, 800, 1400),
  detail("IMG_9472.PNG", "blog/send-from-abroad", 45, 1300, 1200, 800, 1400),
  detail("IMG_9466.PNG", "about/florist-at-work", 0, 620, 1290, 860, 1600),

  ill("hero-bouquet.jpg", "hero/hero-bouquet", 1600),
  ill("the-golden-promise.jpg", "products/the-golden-promise", 1200, 4 / 5),
  ill("precious-moments.jpg", "products/precious-moments", 1200, 4 / 5),
  ill("the-florists-choice.jpg", "products/the-florists-choice", 1200, 4 / 5),
  ill("florist-at-work.jpg", "about/florist-at-work", 1600, 3 / 2),
  ill("finder-feature.jpg", "about/finder-feature", 1200, 4 / 5),
  ill("roses.jpg", "flowers/roses", 1000, 1),
  ill("lilies.jpg", "flowers/lilies", 1000, 1),
  ill("babys-breath.jpg", "flowers/babys-breath", 1000, 1),
  ill("sunflowers.jpg", "flowers/sunflowers", 1000, 1),
  ill("orchids.jpg", "flowers/orchids", 1000, 1),
  ill("chocolates.jpg", "extras/chocolates", 800, 1),
  ill("teddy-bear.jpg", "extras/teddy-bear", 800, 1),
  ill("balloons.jpg", "extras/balloons", 800, 1),
  ill("greeting-card.jpg", "extras/greeting-card", 800, 1),
  ill("premium-wrap.jpg", "extras/premium-wrap", 800, 1),
  ill("birthday-flowers.jpg", "blog/birthday-flowers", 1400, 3 / 2),
  ill("rose-colours.jpg", "blog/rose-colours", 1400, 3 / 2),
  ill("flower-care.jpg", "blog/flower-care", 1400, 3 / 2),
  ill("send-from-abroad.jpg", "blog/send-from-abroad", 1400, 3 / 2),
  ill("card-message.jpg", "blog/card-message", 1400, 3 / 2),
  ill("graduation.jpg", "occasions/graduation", 1000, 4 / 5),
  ill("get-well-soon.jpg", "occasions/get-well-soon", 1000, 4 / 5),
  ill("sympathy.jpg", "occasions/sympathy", 1000, 4 / 5),
  ill("apologies.jpg", "occasions/apologies", 1000, 4 / 5),
];
