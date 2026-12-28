/**
 * Homepage copy. DRAFT for the owner to approve: it describes the general tradition of the
 * hammam and makes no claims about specific products.
 */
export const home = {
  hero: {
    title: "The Moroccan hammam, brought home",
    text: "Bath and body care shaped by the rituals of Morocco, for homes across Canada.",
    action: "Shop the collection",
  },
  introduction:
    "Kanz means treasure in Arabic. Ours is the Moroccan bath: black soap, clay, and time set aside to care for yourself.",
  ritual: {
    title: "The hammam ritual",
    text: "A traditional order for the bath, step by step.",
    steps: [
      { name: "Warm", text: "Let steam and warm water soften the skin before you begin." },
      { name: "Soap", text: "Spread black soap over damp skin, leave it briefly, then rinse." },
      { name: "Scrub", text: "Use a kessa, the woven hammam glove, in long and gentle strokes." },
      { name: "Clay", text: "Smooth on ghassoul clay mixed with water, then rinse it away." },
      { name: "Oil", text: "Finish with body oil or butter while the skin is still damp." },
    ],
  },
  story: {
    title: "Our story",
    text: "[PLACEHOLDER] A short founder story: who started Moroccan Kanz, where the tradition comes from in their life, and why they brought it to Canada.",
    action: "Read about us",
  },
} as const;
