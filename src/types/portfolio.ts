export type PortfolioCategory = 'software' | 'websites';

export interface PortfolioNavItem {
  label: string;
  path: string;
  summary: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  organization: string;
  period: string;
  focus: string;
  highlights: string[];
  isPlaceholder: boolean;
}

export interface ProjectEntry {
  id: string;
  title: string;
  category: PortfolioCategory;
  summary: string;
  highlights: string[];
  stack: string[];
  isPlaceholder: boolean;
}

export interface ContactChannel {
  id: string;
  label: string;
  value: string;
  href: string;
  isPlaceholder: boolean;
}

export interface PortfolioContentConfig {
  ownerName: string;
  roleTitle: string;
  tagline: string;
  navItems: PortfolioNavItem[];
  about: {
    heading: string;
    summary: string;
    note: string;
    resumeLabel: string;
    resumeStatus: string;
    resumeUrl?: string;
    resumeItems: string[];
  };
  experienceSection: {
    heading: string;
    intro: string;
  };
  experience: ExperienceEntry[];
  projectsSection: {
    heading: string;
    intro: string;
  };
  projects: ProjectEntry[];
  contact: {
    heading: string;
    intro: string;
    channels: ContactChannel[];
  };
}
