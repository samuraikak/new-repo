export const navLinks = [
  {
    label: 'Company',
    href: '/about',
    children: [
      { label: 'About Us', href: '/about' },
      { label: 'Success', href: '/success' },
      { label: 'Events', href: '/events' },
      { label: 'Plans', href: '/plans' },
      { label: 'Dashboard', href: '/overview' },
    ],
  },
  { label: 'Plans', href: '/plans' },
  { label: 'Success', href: '/success' },
  {
    label: 'Learn',
    href: '/general-disclaimer',
    children: [
      { label: 'General Disclaimer', href: '/general-disclaimer' },
      { label: 'Member Agreement', href: '/member-agreement' },
      { label: 'Performance Disclosure', href: '/performance-disclosure' },
      { label: 'Privacy Policy', href: '/privacy-policy' },
      { label: 'Terms of Service', href: '/tos' },
      { label: 'Code of Conduct', href: '/coc' },
    ],
  },
  { label: 'Events', href: '/events' },
]

export interface Testimonial {
  name: string
  headline: string
  quote: string
  image: string
}

export const demoAccounts: { name: string; email: string; password: string; plan: string }[] = [
  { name: 'Demo Trader', email: 'demo@stocknavigators.app', password: 'demo123', plan: 'Starter' },
  { name: 'Alex Chen', email: 'alex@example.com', password: 'alex123', plan: 'Growth' },
  { name: 'Maya Patel', email: 'maya@example.com', password: 'maya123', plan: 'Professional' },
  { name: 'Jordan Lee', email: 'jordan@example.com', password: 'jordan123', plan: 'Elite' },
  { name: 'Sam Rivera', email: 'sam@example.com', password: 'sam123', plan: 'Platinum' },
]

export const testimonials: Testimonial[] = [
  {
    name: 'JP, Verified Stock Navigators Student',
    headline: 'Passed 6 Funded Evaluation Accounts With $300,000 in Trading Capital',
    quote:
      'I wanted freedom—to do what I wanted, when I wanted. With Stock Navigators, I\u2019ve achieved that.',
    image: '/assets/wrx0hPv63Xns8EqOK3WWRTPbYk.png',
  },
  {
    name: 'Fred, Verified Stock Navigators Student',
    headline: 'Experienced exponential growth in Daily Profits',
    quote:
      'Like within weeks I was making a $1,000 a day. It is almost unreal and I owe a lot to you all for that.',
    image: '/assets/tOhEzDpcj7GJTzjsjsffGJEZDAM.png',
  },
  {
    name: 'Eric, Verified Stock Navigators Student',
    headline: 'Transitioned to trading full-time, replacing his traditional businesses',
    quote: 'I just wish I would have found it 20 years ago.',
    image: '/assets/jIiXqhr2ivyuV2YcqQptOa7bjPY.png',
  },
  {
    name: 'Roy, Verified Stock Navigators Student',
    headline: 'Retired to focus on trading full-time after becoming successful',
    quote:
      'I\u2019m speaking from my heart, Stock Navigators is the real thing, and the real family and the members are so helpful.',
    image: '/assets/pCtUn53vni2SP3pv77xextt9nZw.png',
  },
  {
    name: 'Lisa, Verified Stock Navigators Student',
    headline: 'Continuously sees profits after fully transitioning to live trading',
    quote: 'I grew my account by 29%. Wow.',
    image: '/assets/27MuTWLLsmQW989dEOgFew3XQo.png',
  },
]

export const strategySlides = [
  '/assets/Jjs5hS7uQxfAv1qSwfW8tDvdd00.svg',
  '/assets/p1kNZDphRYydZIXhnbvJ3LvUNQI.svg',
  '/assets/cohiBbhIGnDWYhroPELIbsnQxI.svg',
  '/assets/jOxgCnXITsZ2jJYHQIQViiRdGcc.svg',
  '/assets/BHA0QgqWBCdwA5X2oFEmqic.svg',
]

export const legalLinks = [
  { label: 'General Disclaimer', href: '/general-disclaimer' },
  { label: 'Member Agreement', href: '/member-agreement' },
  { label: 'Performance Disclosure', href: '/performance-disclosure' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Terms of Service', href: '/tos' },
  { label: 'Code of Conduct', href: '/coc' },
]

export const events = [
  {
    title: 'Weekly Market Outlook',
    date: 'Every Monday · 7:00 PM ET',
    description:
      'A live review of the week ahead, key levels to watch, and the setups our strategy is tracking across all markets.',
    spots: 'Open to members',
  },
  {
    title: 'Live Trading Room',
    date: 'Mon–Thu · 9:30 AM – 4:00 PM ET',
    description:
      'Trade alongside our instructors in real time. Watch entries, exits, and risk management as the market opens.',
    spots: 'Members only',
  },
  {
    title: 'Foundations Workshop',
    date: 'Every Saturday · 11:00 AM ET',
    description:
      'A step-by-step deep dive into the core strategy — the one approach we use for every market condition.',
    spots: 'Free for everyone',
  },
]