import type { PublicSurveyContent } from "@/lib/public-survey/content/types";

/**
 * 영어 번역본. 문항 id·선택지 라벨·결과 매핑은 한국어와 1:1 로 같다.
 * 결과 설명 박스는 줄마다 한 줄로 보여야 하므로(nowrap + 글자 크기 자동 축소) 줄을 짧게 나눴다.
 */
export const EN_CONTENT: PublicSurveyContent = {
  lang: "en",
  landingCta: "Find My Collagen Routine",
  touchHint: "Tap anywhere to start",
  wrapProductLabels: true,
  nav: { back: "Back", restart: "Start Over", retake: "Retake the Quiz" },
  loading: "Finding the right products for you",
  restartConfirm: {
    message: "Go back to the start?",
    description: "You won't be able to see this result again.",
    confirm: "Start Over",
    cancel: "Cancel",
  },
  questions: [
    {
      id: "q1",
      order: 1,
      question: "Have you heard of\n'BIODANCE' before?",
      choices: {
        A: "A true BIODANCE fan!\nI'm already using their products.",
        B: "Haven't tried it yet,\nbut I've seen it a lot at Olive Young and on social media.",
        C: "I've heard the name,\nbut I don't really know their products.",
        D: "This pop-up is\nmy first time hearing about it!",
      },
    },
    {
      id: "q2",
      order: 2,
      question: "What comes to mind\nwith 'collagen skincare'?",
      choices: {
        A: "Not for me yet!\nI'll start when skin elasticity becomes a concern.",
        B: "Firmness and wrinkle care.\nIt feels like anti-aging skincare.",
        C: "Bouncy, plump skin!\nIt keeps my skin firm and healthy.",
        D: "An easy daily routine!\nSomething worth starting now and keeping up.",
      },
    },
    {
      id: "q3",
      order: 3,
      question: "Which best describes\nyour skincare style?",
      choices: {
        A: "Simple is best!\nI only use the essentials.",
        B: "Smooth makeup is everything!\nI carefully prep my skin before makeup.",
        C: "Hydration and glow on the go!\nI refresh whenever my skin feels dry or dull.",
        D: "Special care is a must!\nOn big days, I go all in, even with sheet masks.",
      },
    },
    {
      id: "q4",
      order: 4,
      question: "Which best describes\nyour makeup today?",
      choices: {
        A: "Bare-face day!\nNo makeup, just my basic skincare today.",
        B: "Light everyday look!\nA thin, fresh base for a natural finish.",
        C: "Full makeup day!\nIt has to last, so I want to keep my skin fresh all day.",
        D: "Big day tomorrow!\nExtra care tonight so my makeup goes on smoothly.",
      },
    },
    {
      id: "q5",
      order: 5,
      question: "Which BIODANCE collagen product\nare you most curious about?",
      choices: {
        A: "Preps skin texture before makeup\nCollagen Serum",
        B: "Instant hydration whenever you need it\nCollagen Jelly Mist",
        C: "Intensive care before a big day\nCollagen Mask Pack",
        D: "Curious about other collagen products too!\nBubble Booster, Eye Patch, and more",
      },
    },
  ],
  routines: {
    A: {
      eyebrow: "Bare-Face Day!",
      headline: "A Dewy Collagen Routine for Glowing Bare Skin!",
      products: [
        { key: "bubbleBooster", label: "Bubble Booster" },
        { key: "serum", label: "Collagen Serum" },
        { key: "cream", label: "Collagen Cream" },
      ],
      description: [
        [{ text: "No makeup today? Focus on your skin's own condition!" }],
        [{ text: "Start with the Bubble Booster", bold: true }, { text: ", an easy apply-on mask," }],
        [
          { text: "then " },
          { text: "hydrate with serum and cream", bold: true },
          { text: " for bouncy, dewy skin." },
        ],
      ],
      keyPoints: ["Hydration", "Daily Care", "Bouncy Skin"],
    },
    B: {
      eyebrow: "Light Everyday Look!",
      headline: "A Daily Collagen Routine for Flawless Makeup!",
      products: [
        { key: "tonerPad", label: "Collagen Toner Pad" },
        { key: "serum", label: "Collagen Serum" },
        { key: "jellyMist", label: "Collagen Jelly Mist" },
      ],
      description: [
        [{ text: "Even with light makeup, skin prep is a must!" }],
        [
          { text: "Smooth skin with toner pads", bold: true },
          { text: ", " },
          { text: "prep with serum", bold: true },
          { text: "," },
        ],
        [{ text: "and " }, { text: "keep skin dewy with the mist", bold: true }, { text: " all day long." }],
      ],
      keyPoints: ["Smooth Texture", "Everyday Prep", "Hydration Boost"],
    },
    C: {
      eyebrow: "Full Makeup Day!",
      headline: "A Firming Collagen Routine for Full Makeup",
      products: [
        { key: "eyePatch", label: "Collagen Eye Patch" },
        { key: "serum", label: "Collagen Serum" },
        { key: "jellyMist", label: "Collagen Jelly Mist" },
      ],
      description: [
        [{ text: "Going full glam? Prep every detail!" }],
        [{ text: "Care for your eye area with eye patches", bold: true }, { text: "," }],
        [{ text: "prep firm skin with serum", bold: true }, { text: ", and" }],
        [{ text: "refresh anytime with the jelly mist", bold: true }, { text: " on the go." }],
      ],
      keyPoints: ["Eye Care", "Pre-Makeup Prep", "Refresh Anytime"],
    },
    D: {
      eyebrow: "Big Day Tomorrow!",
      headline: "An Intensive Collagen Routine for Flawless Makeup!",
      products: [
        { key: "tonerPad", label: "Collagen Toner Pad" },
        { key: "serum", label: "Collagen Serum" },
        { key: "maskPack", label: "Collagen Mask Pack" },
      ],
      description: [
        [{ text: "Tomorrow's flawless makeup starts tonight!" }],
        [
          { text: "Smooth texture with toner pads", bold: true },
          { text: ", " },
          { text: "fill up with serum", bold: true },
          { text: "," },
        ],
        [
          { text: "then " },
          { text: "give intensive care with a mask pack", bold: true },
          { text: " for tomorrow." },
        ],
      ],
      keyPoints: ["Night-Before Care", "Smooth Texture", "Tomorrow's Glow"],
    },
  },
};
