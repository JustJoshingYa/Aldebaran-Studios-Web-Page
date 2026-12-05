// All pitch copy lives here so it can be edited without touching layout code.
// TODO: replace the placeholder text with your real content.

export const site = {
  studio: 'Aldebaran Studios',
  product: 'Project Name',
  tagline: 'One sentence that says what the project does and who it is for.',

  problem: {
    heading: 'The problem',
    intro: 'Describe the situation your users are in today and why it hurts.',
    points: [
      { title: 'Pain point one', body: 'What goes wrong, for whom, and how often.' },
      { title: 'Pain point two', body: 'Why existing tools or workarounds fall short.' },
      { title: 'Pain point three', body: 'What it costs: time, money, safety, frustration.' },
    ],
  },

  solution: {
    heading: 'How we solve it',
    intro: 'Summarise your approach in one or two sentences.',
    points: [
      { title: 'Solves pain one', body: 'The feature or idea that addresses it.' },
      { title: 'Solves pain two', body: 'The feature or idea that addresses it.' },
      { title: 'Solves pain three', body: 'The feature or idea that addresses it.' },
    ],
  },

  howTo: {
    heading: 'How to use it',
    steps: [
      { title: 'Install', body: 'Where to get the app and what it runs on.' },
      { title: 'Start a session', body: 'The app shows a code like K7QF-9XM2-PR4D when it starts recording.' },
      { title: 'Use your phone', body: 'Telemetry is uploaded in the background while the session runs.' },
      { title: 'View your data', body: 'Enter the code on the Telemetry page to see that session’s readings.' },
    ],
  },
} as const
