import linkedInCv from './linkedin-cv.json'

export const profile = {
  name: 'Faizan Bardai',
  title: 'Full Stack Software Engineer',
  location: 'Munich, Germany',
  email: 'faizan.badruddin.bardai@gmail.com',
  github: 'https://github.com/faizanbardai',
  linkedin: 'https://www.linkedin.com/in/faizanbardai',
  resume: '/faizan-bardai-resume.pdf',
  summary:
    'For 6+ years, I’ve built web applications and serverless services, from technical design through production. My work spans TypeScript, React, Node.js, PostgreSQL, and AWS, with a focus on testing and reliability.',
}

export const projects = [
  {
    name: 'ContractHero',
    id: 'contracthero',
    category: 'Browser-based PDF extraction',
    description:
      'Extract text from PDFs in your browser. The app reads embedded text with PDF.js and runs OCR only where it’s needed, keeping documents on the device.',
    technologies: ['Next.js', 'TypeScript', 'PDF.js', 'Tesseract.js'],
    source: 'https://github.com/faizanbardai/ContractHero',
    workflow: 'ci.yml',
    demo: 'https://contracthero.vercel.app/',
    screenshot: {
      src: '/projects/contracthero.webp',
      width: 1440,
      height: 1080,
      alt: 'ContractHero workspace showing page navigation, extraction results, and text export controls',
    },
  },
  {
    name: 'Track Time',
    id: 'track-time',
    category: 'Offline-capable event tracker',
    description:
      'Follow countdowns, elapsed time, and progress through date ranges. Track Time handles time zones and stores events in the browser so they’re available offline.',
    technologies: ['Next.js', 'TypeScript', 'IndexedDB', 'Serwist'],
    source: 'https://github.com/faizanbardai/track-time',
    workflow: 'ci.yml',
    demo: 'https://track-event.vercel.app/',
    screenshot: {
      src: '/projects/track-time.webp',
      width: 720,
      height: 1469,
      alt: 'Track Time event list showing countdowns and progress bars for sample events',
    },
  },
]

export const experience = [
  {
    company: 'Carly Solutions GmbH & Co. KG',
    role: 'Full Stack Developer',
    location: 'Munich, Germany',
    dates: 'Jul 2024 – Present',
    highlights: [
      'Own the lambda-website-api repository, including maintenance, Sentry error analysis, logging improvements, and alert tuning.',
      'Maintain approximately 70% test coverage and built Cypress end-to-end tests for publishing questions and managing comments in Community.',
      'Maintain serverless APIs across Community, Checkout, Website, User API, and Solutions. Contribute to payment integrations, Node.js upgrades, and CI/CD monitoring.',
    ],
  },
  {
    company: 'Unetiq GmbH',
    role: 'Full Stack Developer',
    location: 'Munich, Germany',
    dates: 'Sep 2020 – Jun 2024',
    highlights: [
      'Took enterprise projects from architecture to production, building a web application from scratch for Telefónica and extending Plansee SE’s existing codebase.',
      'Developed Node.js services, PostgreSQL data models, and interfaces with React, Angular, and Vue.js.',
      'Implemented WebSocket communication, integrated Express and Flask for data-science workloads, and delivered Docker-based deployments with GitLab and AWS.',
    ],
  },
  {
    company: 'Celeritas Solutions',
    role: 'Assistant Project Manager / Business Development Associate',
    location: 'Karachi, Pakistan',
    dates: 'Jan 2016 – Sep 2018',
    highlights: [
      'Coordinated clients, designers, and engineers, analyzed app and CMS usage, supported product improvements, and delivered technical demos.',
    ],
  },
]

export const skills = [
  {
    name: 'Languages & frontend',
    items: ['TypeScript', 'JavaScript (ES6+)', 'React', 'Next.js', 'Angular', 'Vue.js', 'HTML5', 'CSS3'],
  },
  {
    name: 'Backend & cloud',
    items: ['Node.js', 'Express.js', 'Python', 'REST APIs', 'Serverless architecture', 'AWS', 'Microservices', 'WebSockets', 'Strapi'],
  },
  {
    name: 'Data, DevOps & testing',
    items: ['PostgreSQL', 'Sequelize', 'Docker', 'GitLab CI/CD', 'Git', 'Jest', 'Cypress', 'Sentry', 'Monitoring & alerting'],
  },
  {
    name: 'Spoken languages',
    items: ['English (professional)', 'Urdu (professional)', 'German (A2)'],
  },
]

export const education = [
  { degree: 'MBA, IT Management', school: 'IUBH University of Applied Sciences', dates: '2018–2020' },
  { degree: 'Full Stack Software Engineering Diploma', school: 'EPICODE', dates: '2019–2020' },
  { degree: 'BE', school: 'NED University of Engineering and Technology', dates: '2008–2012' },
]

export const certifications = [
  'React: Creating and Hosting a Full-Stack Site',
  'Web Security: User Authentication and Access Control',
  'Back End Development and APIs',
  'JavaScript Algorithms and Data Structures',
]

const recommendations: { author: string; quote: string }[] =
  linkedInCv.recommendations

export const cv = {
  experience: linkedInCv.experience.length
    ? linkedInCv.experience
    : experience.map((job) => ({ ...job, summary: '' })),
  education: linkedInCv.education.length ? linkedInCv.education : education,
  certifications: linkedInCv.certifications.length
    ? linkedInCv.certifications
    : certifications.map((name) => ({ name, issuer: '' })),
  recommendations,
}
