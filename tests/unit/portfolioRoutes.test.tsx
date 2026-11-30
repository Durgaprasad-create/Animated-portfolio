import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/Router';
import { PORTFOLIO_CONTENT } from '@/data/portfolio';
import { isDevLabsEnabled } from '@/dev/devGuard';
import { useExperienceStore } from '@/state/useExperienceStore';

function renderAtRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('Portfolio foundation routes', () => {
  it('keeps `/` free of upfront identity/nav and lets Skip Intro enter PORTFOLIO_ACTIVE', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    expect(screen.queryByRole('heading', { name: 'Durga Prasad' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Portfolio navigation' }),
    ).not.toBeInTheDocument();

    const skipButton = screen.getByRole('button', { name: 'Skip Intro' });
    await user.click(skipButton);
    expect(useExperienceStore.getState().interactionState).toBe('PORTFOLIO_ACTIVE');
  });

  it('renders owner identity and core navigation on `/portfolio` fallback route', () => {
    renderAtRoute('/portfolio');

    expect(screen.getByRole('heading', { name: 'Durga Prasad' })).toBeInTheDocument();
    expect(screen.getAllByText('Software Developer').length).toBeGreaterThan(0);

    const nav = within(screen.getByRole('navigation', { name: 'Portfolio navigation' }));
    expect(nav.getByRole('link', { name: 'About' })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Experience' })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Projects' })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Contact' })).toBeInTheDocument();
  });

  it('renders About with résumé support, Experience with Ailenc, and Contact independently', () => {
    const { unmount } = renderAtRoute('/about');
    expect(screen.getByRole('heading', { name: 'About' })).toBeInTheDocument();
    expect(screen.getByText(PORTFOLIO_CONTENT.about.summary)).toBeInTheDocument();
    expect(screen.getByText(PORTFOLIO_CONTENT.about.resumeLabel)).toBeInTheDocument();
    unmount();

    const expView = renderAtRoute('/experience');
    expect(screen.getByRole('heading', { name: 'Experience' })).toBeInTheDocument();
    expect(screen.getAllByText(/Ailenc/).length).toBeGreaterThan(0);
    expect(screen.getByText(PORTFOLIO_CONTENT.experience[0]!.role)).toBeInTheDocument();
    expView.unmount();

    renderAtRoute('/contact');
    expect(screen.getByRole('heading', { name: 'Contact' })).toBeInTheDocument();
    expect(screen.getByText('placeholder@example.com')).toBeInTheDocument();
  });

  it('filters Projects between Software and Websites categories', async () => {
    const user = userEvent.setup();
    renderAtRoute('/projects');

    const softwareTitle = PORTFOLIO_CONTENT.projects.find((p) => p.category === 'software')!.title;
    const websiteTitle = PORTFOLIO_CONTENT.projects.find((p) => p.category === 'websites')!.title;

    expect(screen.getByText(softwareTitle)).toBeInTheDocument();
    expect(screen.queryByText(websiteTitle)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Websites/i }));
    expect(screen.getByText(websiteTitle)).toBeInTheDocument();
    expect(screen.queryByText(softwareTitle)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /All/i }));
    expect(screen.getByText(softwareTitle)).toBeInTheDocument();
    expect(screen.getByText(websiteTitle)).toBeInTheDocument();
  });

  it('excludes /dev/* lab routes on public production hosts unless explicitly enabled', () => {
    expect(isDevLabsEnabled({ isDev: false, hostname: 'durga-portfolio.com' })).toBe(false);
    expect(isDevLabsEnabled({ isDev: true, disableFlag: 'true', hostname: 'localhost' })).toBe(
      false,
    );
    expect(isDevLabsEnabled({ isDev: false, hostname: 'localhost' })).toBe(true);
    expect(
      isDevLabsEnabled({ isDev: false, enableFlag: 'true', hostname: 'preview.example.com' }),
    ).toBe(true);
  });
});
