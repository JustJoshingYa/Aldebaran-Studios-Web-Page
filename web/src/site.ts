// All pitch copy lives here so it can be edited without touching layout code.
// TODO: replace the placeholder text with your real content.

export const site = {
  studio: 'Aldebaran Studios',
  product: 'Aldebaran, Taurus Eye CAD',
  tagline: 'See through the eye of the bull to create professional CAD designs in Augmented Reality with Open Source tools.',

  problem: {
    heading: 'The problem',
    intro: 'AR CAD could be useful tool in many industries, but runs into a few key issues that prevent it from being practical in professional settings.',
    points: [
      { title: 'Poor Development', body: 'Most AR CAD tools are made as gimmicks, that provide limited functionality, and cannot be used for professional work. ' },
      { title: 'Difficult Entry', body: 'The difference in software and OS between different devices prevents options from working across differing devices. These devices are also often expensive.' },
      { title: 'Inability to meet specific needs', body: 'Professional users will often do tasks that are unique to their workflow, and existing AR tools lack the customization options common in traditional CAD software.' },
    ],
  },

  solution: {
    heading: 'How we solve it',
    intro: 'Our goal is to create a professional AR CAD tool that addresses the key issues preventing its practical use in professional settings.',
    points: [
      { title: 'Development', body: 'By focusing on the foundations of real professional CAD programs, and using our real life experience in CAD, we can create a tool that can actually be used for professional work.' },
      { title: 'Entry Points', body: 'The program is designed to be accessible from a variety of devices. The program has been made on android, meaning it can be ran from any phone, or meta VR devices. IOS support is also possible(We did not have a mac for xcode ;( ).' },
      { title: 'Customization', body: 'This app allows users to code and upload their own CAD tools and extensions, allowing specific workflows to be met more effectively.' },
    ],
  },

  howTo: {
    heading: 'How to use it',
    steps: [
      { title: 'Setup', body: 'The APK can be downloaded and installed on your Android device. You can use the existing tool created by the community to create a customized vr headset for your device.' },
      { title: 'Start a session', body: 'A session begins immediately upon launching the app. Begin designing by creating a sketch and extruding it.' },
      { title: 'Use your phone', body: 'Telemetry is uploaded in the background while the session runs.' },
      { title: 'View your data', body: 'Enter the code on the Telemetry page to see that session’s readings.' },
    ],
  },
} as const
