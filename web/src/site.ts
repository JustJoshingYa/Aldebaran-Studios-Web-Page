// The words on the pitch page live here, separate from the layout code, so you can
// rewrite copy without touching components. See docs/BUILD-GUIDE.md, step 1.
//
// TODO(step 1): fill in your real content, then add the rest of what Home needs, for example:
//   problem:  { heading, intro, points: [{ title, body }, ...] }
//   solution: { heading, intro, points: [...] }
//   howTo:    { heading, steps: [{ title, body }, ...] }

export const site = {
  studio: 'Aldebaran Studios',
  product: 'Project Name',
  tagline: 'One sentence that says what the project does and who it is for.',
} as const
