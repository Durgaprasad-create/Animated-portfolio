import type { PortfolioContentConfig } from '@/types/portfolio';

/**
 * Canonical portfolio content configuration.
 * All copy, experience timelines (Ailenc), project categories (Software & Websites),
 * résumé hooks, and contact channels live here separately from presentation components.
 * Placeholder text will be replaced with final copy in the creative refinement phase.
 */
export const PORTFOLIO_CONTENT: PortfolioContentConfig = {
  ownerName: 'Durga Prasad',
  roleTitle: 'Software Developer',
  tagline:
    'Interactive morning walk portfolio linking 3D storytelling with accessible software engineering work.',
  navItems: [
    { label: 'About', path: '/about', summary: 'Background, engineering focus & résumé' },
    { label: 'Experience', path: '/experience', summary: 'Ailenc professional experience' },
    { label: 'Projects', path: '/projects', summary: 'Software & Websites' },
    { label: 'Contact', path: '/contact', summary: 'Direct communication channels' },
  ],
  about: {
    heading: 'About',
    summary:
      'Placeholder biography for Durga Prasad, Software Developer. Final narrative, visual polish, and portrait details will be authored in the next creative phase.',
    note: 'Available both inside the interactive smartphone experience and via independent accessible portfolio routes.',
    resumeLabel: 'Résumé',
    resumeStatus: 'Résumé integration ready — PDF asset & download link pending next phase.',
    resumeItems: [
      'Placeholder summary: Full-stack TypeScript & React application engineering.',
      'Placeholder summary: Interactive 3D web architecture with Three.js & GSAP.',
      'Placeholder summary: Predictable state modeling, API integration, and automated testing.',
    ],
  },
  experienceSection: {
    heading: 'Experience',
    intro: 'Professional software engineering background including work at Ailenc.',
  },
  experience: [
    {
      id: 'exp-ailenc',
      role: 'Software Developer (Placeholder)',
      organization: 'Ailenc',
      period: 'Role Timeline Placeholder',
      focus: 'Full-Stack Web Applications & Product Systems',
      highlights: [
        'Placeholder highlight: Building scalable frontend and API workflows with clean architecture.',
        'Placeholder highlight: Collaborating across product engineering features (final details pending next phase).',
      ],
      isPlaceholder: true,
    },
    {
      id: 'exp-additional-placeholder',
      role: 'Interactive Systems Developer (Placeholder)',
      organization: 'Additional Role Placeholder',
      period: 'Timeline Placeholder',
      focus: 'Real-Time UI & Web Performance',
      highlights: [
        'Placeholder highlight: Modular UI components, deterministic state flows, and test coverage.',
        'Placeholder highlight: Progressive enhancement with reduced-motion and accessibility support.',
      ],
      isPlaceholder: true,
    },
  ],
  projectsSection: {
    heading: 'Projects',
    intro: 'Work organized across Software systems and Websites.',
  },
  projects: [
    {
      id: 'proj-software-1',
      title: 'Clinical Workflow Platform (Placeholder)',
      category: 'software',
      summary:
        'Temporary software project entry validating the Software category data contract and filtering.',
      highlights: [
        'Structured domain modeling and role-separated UI.',
        'Placeholder metrics and final case-study media deferred to Phase 3.',
      ],
      stack: ['TypeScript', 'React', 'System Architecture'],
      isPlaceholder: true,
    },
    {
      id: 'proj-software-2',
      title: 'Realtime Telemetry & State Engine (Placeholder)',
      category: 'software',
      summary:
        'Temporary software project entry representing backend-integrated operational tools.',
      highlights: [
        'Deterministic state machine patterns and test coverage.',
        'Placeholder entry pending final portfolio content review.',
      ],
      stack: ['TypeScript', 'State Machines', 'Testing'],
      isPlaceholder: true,
    },
    {
      id: 'proj-website-1',
      title: 'Modern Business Showcase (Placeholder)',
      category: 'websites',
      summary:
        'Temporary website project entry validating the Websites category filter and layout.',
      highlights: [
        'Responsive grid structure and fast initial render.',
        'Placeholder copy pending final media and links.',
      ],
      stack: ['React', 'Tailwind CSS', 'Vite'],
      isPlaceholder: true,
    },
    {
      id: 'proj-website-2',
      title: 'Interactive Product Microsite (Placeholder)',
      category: 'websites',
      summary: 'Temporary website project entry demonstrating multi-item category display.',
      highlights: [
        'Accessible navigation and lightweight asset delivery.',
        'Placeholder entry for Phase 1 structural validation.',
      ],
      stack: ['Three.js', 'GSAP', 'Accessibility'],
      isPlaceholder: true,
    },
  ],
  contact: {
    heading: 'Contact',
    intro:
      'Placeholder communication channels — verified direct email and social links will be wired in the next phase.',
    channels: [
      {
        id: 'email',
        label: 'Email',
        value: 'placeholder@example.com',
        href: 'mailto:placeholder@example.com',
        isPlaceholder: true,
      },
      {
        id: 'github',
        label: 'GitHub',
        value: 'github.com/placeholder-handle',
        href: 'https://github.com',
        isPlaceholder: true,
      },
      {
        id: 'linkedin',
        label: 'LinkedIn',
        value: 'linkedin.com/in/placeholder-handle',
        href: 'https://www.linkedin.com',
        isPlaceholder: true,
      },
    ],
  },
};
