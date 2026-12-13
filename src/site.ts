// One place to edit everything site-wide. Change these to your details.
export const SITE = {
  name: 'devnetauto',
  // Shown in the header prompt: <user>@devnetauto:~$
  promptUser: 'boyd',
  title: 'DevNetAuto',
  tagline: 'Network automation you can watch work.',
  // Used for meta tags, RSS, and the footer.
  description:
    'Network automation and AI agents that show their work. Projects, live demos, a public lab and field notes on Nautobot, Golden Config, source of truth and read-only AI for NetOps.',
  author: 'Boyd Tweed',
  // Your real domain. Must match astro.config.mjs `site`.
  url: 'https://devnetauto.com',
  nav: [
    { label: 'work', href: '/projects' },
    { label: 'lab', href: '/lab' },
    { label: 'writing', href: '/posts' },
    { label: 'about', href: '/about' },
  ],
  social: {
    linkedin: 'https://www.linkedin.com/in/boyd-tweed-b4672519/',
    github: 'https://github.com/ttweed98',
  },
};
