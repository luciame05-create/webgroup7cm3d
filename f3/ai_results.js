// Group 7 · CM3D · Phase 3 — section 06 "Testing the limits of AI" (Lucía, Gemini)
// Only this file changes when the results arrive.
// v = verdict: 'yes' (right), 'almost', 'no' (wrong), '' (not tested yet) · note = one short sentence
// Images: f3/ai_paimio_1.jpg, f3/ai_paimio_2.jpg, f3/ai_wiggle_1.jpg, f3/ai_wiggle_2.jpg
// done: false -> missing images show "coming soon"; true -> missing tries are hidden
window.AI_RESULTS = {
  done: true,
  chairs: {
    paimio: {
      try1: { v: 'almost', note: 'The bent frame and the proportions are excellent, honestly better than ours, and the seat sits just right. But it missed the black seat and back of our version: everything came out in birch.' },
      try2: { v: 'yes', note: 'It kept the shape perfectly.' }
    },
    wiggle: {
      try1: { v: 'yes', note: 'Perfect: three and a half waves, and real corrugated cardboard.' },
      try2: { v: 'yes', note: 'Exactly like ours.' }
    }
  },
  closing: 'When it comes to making images, AI is already ahead of our renders. When it comes to 3D modelling, without good prompts, drawings, clear instructions and the right (paid) AI, we humans are still ahead. But not for long.'
};
