import { useMemo, useState } from 'react';
import { CategoryFilter, type FilterOption } from '@/components/CategoryFilter';
import { PORTFOLIO_CONTENT } from '@/data/portfolio';
import type { PortfolioCategory } from '@/types/portfolio';

type ProjectFilterValue = 'all' | PortfolioCategory;

interface SectionHeadingProps {
  id: string;
  level?: 'h1' | 'h2';
  className?: string;
  children: string;
}

function SectionHeading({ id, level = 'h1', className, children }: SectionHeadingProps) {
  if (level === 'h2') {
    return (
      <h2 id={id} className={className}>
        {children}
      </h2>
    );
  }
  return (
    <h1 id={id} className={className}>
      {children}
    </h1>
  );
}

interface SectionProps {
  headingLevel?: 'h1' | 'h2';
}

export function AboutSection({ headingLevel = 'h1' }: SectionProps) {
  const { about, ownerName, roleTitle } = PORTFOLIO_CONTENT;

  return (
    <section aria-labelledby="about-heading" className="space-y-5">
      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          {ownerName} · {roleTitle}
        </p>
        <SectionHeading
          id="about-heading"
          level={headingLevel}
          className="mt-2 text-2xl font-bold tracking-tight"
        >
          {about.heading}
        </SectionHeading>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          {about.summary}
        </p>
        <p className="mt-3 rounded-lg bg-[var(--color-bg-muted)] px-3.5 py-2.5 text-xs text-[var(--color-text-secondary)]">
          {about.note}
        </p>
      </div>

      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
            {about.resumeLabel}
          </h2>
          {about.resumeUrl ? (
            <a
              href={about.resumeUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)] transition hover:opacity-90"
            >
              Open Résumé
            </a>
          ) : (
            <span className="rounded-md bg-[var(--color-bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)]">
              {about.resumeStatus}
            </span>
          )}
        </div>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--color-text-secondary)]">
          {about.resumeItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ExperienceSection({ headingLevel = 'h1' }: SectionProps) {
  const { experienceSection, experience } = PORTFOLIO_CONTENT;

  return (
    <section aria-labelledby="experience-heading" className="space-y-5">
      <div>
        <SectionHeading
          id="experience-heading"
          level={headingLevel}
          className="text-2xl font-bold tracking-tight"
        >
          {experienceSection.heading}
        </SectionHeading>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{experienceSection.intro}</p>
      </div>

      <div className="space-y-4">
        {experience.map((entry) => (
          <article
            key={entry.id}
            className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
                {entry.role}
              </h3>
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                {entry.period}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-[var(--color-accent)]">
              {entry.organization} · {entry.focus}
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-text-secondary)]">
              {entry.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ProjectsSection({ headingLevel = 'h1' }: SectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<ProjectFilterValue>('software');

  const counts = useMemo(() => {
    const software = PORTFOLIO_CONTENT.projects.filter((p) => p.category === 'software').length;
    const websites = PORTFOLIO_CONTENT.projects.filter((p) => p.category === 'websites').length;
    return { all: PORTFOLIO_CONTENT.projects.length, software, websites };
  }, []);

  const filterOptions: FilterOption<ProjectFilterValue>[] = [
    { value: 'software', label: 'Software', count: counts.software },
    { value: 'websites', label: 'Websites', count: counts.websites },
    { value: 'all', label: 'All', count: counts.all },
  ];

  const visibleProjects = useMemo(() => {
    if (selectedCategory === 'all') {
      return PORTFOLIO_CONTENT.projects;
    }
    return PORTFOLIO_CONTENT.projects.filter((project) => project.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <section aria-labelledby="projects-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <SectionHeading
            id="projects-heading"
            level={headingLevel}
            className="text-2xl font-bold tracking-tight"
          >
            {PORTFOLIO_CONTENT.projectsSection.heading}
          </SectionHeading>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            {PORTFOLIO_CONTENT.projectsSection.intro}
          </p>
        </div>

        <CategoryFilter
          options={filterOptions}
          activeValue={selectedCategory}
          onChange={setSelectedCategory}
          ariaLabel="Project categories"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {visibleProjects.map((project) => (
          <article
            key={project.id}
            className="flex flex-col justify-between rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5"
          >
            <div>
              <span className="inline-block rounded bg-[var(--color-bg-muted)] px-2 py-0.5 text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase">
                {project.category === 'software' ? 'Software' : 'Websites'}
              </span>
              <h3 className="mt-2 text-base font-semibold text-[var(--color-text-primary)]">
                {project.title}
              </h3>
              <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{project.summary}</p>
              <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[var(--color-text-secondary)]">
                {project.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {project.stack.map((tech) => (
                <span
                  key={tech}
                  className="rounded border border-[var(--color-border-subtle)] px-2 py-0.5 text-xs text-[var(--color-text-secondary)]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ContactSection({ headingLevel = 'h1' }: SectionProps) {
  const { contact } = PORTFOLIO_CONTENT;

  return (
    <section aria-labelledby="contact-heading" className="space-y-5">
      <div>
        <SectionHeading
          id="contact-heading"
          level={headingLevel}
          className="text-2xl font-bold tracking-tight"
        >
          {contact.heading}
        </SectionHeading>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{contact.intro}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {contact.channels.map((channel) => (
          <a
            key={channel.id}
            href={channel.href}
            target={channel.href.startsWith('http') ? '_blank' : undefined}
            rel={channel.href.startsWith('http') ? 'noreferrer' : undefined}
            className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5 transition hover:border-[var(--color-accent)]"
          >
            <p className="text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase">
              {channel.label}
            </p>
            <p className="mt-1.5 break-all text-sm font-medium text-[var(--color-text-primary)]">
              {channel.value}
            </p>
          </a>
        ))}
      </div>
    </section>
  );
}
