import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetInstanceConfig } from '@/lib/instance-config';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BetaBanner,
  buildBiciRadarTrackingEvent,
} from '@/app/dashboard/_components/BetaBanner';
import {
  BICIRADAR_WELCOME_MODAL_DISMISSED_STORAGE_KEY,
  FEEDBACK_BANNER_DISMISSED_STORAGE_KEY,
  FEEDBACK_MODAL_LAST_DISMISSED_VISIT_STORAGE_KEY,
  FEEDBACK_VISIT_COUNT_STORAGE_KEY,
} from '@/lib/feedback';

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => ({ pathname: '/dashboard' }),
  };
});

vi.mock('@/app/_components/FeedbackCta', () => ({
  FeedbackCta: ({
    children,
    className,
  }: {
    children: ReactNode;
    className?: string;
  }) => (
    <a href="https://tally.so/r/ZjRAXz" className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: ReactNode; open?: boolean }) => (
    <div data-dialog-open={open}>{children}</div>
  ),
  DialogContent: ({ children }: { children: ReactNode }) => (
    <div role="dialog" aria-label="Cerrar dialogo de feedback">{children}</div>
  ),
  DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

function renderBannerWithStorage(entries: Array<[string, string]>) {
  const storage = new Map<string, string>(entries);
  const windowStub = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    },
  };

  vi.stubGlobal('window', windowStub);

  return {
    html: renderToStaticMarkup(<BetaBanner />),
    storage,
  };
}

describe('BetaBanner client feedback behavior', () => {
  beforeEach(() => {
    vi.stubEnv('FEATURE_BICIRADAR_PROMO', 'true');
    vi.stubEnv('FEATURE_FEEDBACK', 'true');
    vi.stubEnv('FEEDBACK_URL', 'https://tally.so/r/ZjRAXz');
    resetInstanceConfig();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('renders the updated BiciRadar welcome copy on first visit', () => {
    const { html } = renderBannerWithStorage([]);

    expect(html).toContain('Pedalea con menos sorpresas con BiciRadar');
    expect(html).toContain('Mira incidencias, cortes y avisos útiles antes de salir en bici');
    expect(html.match(/Ver BiciRadar/g)?.length).toBe(2);
  });

  it('shows the feedback modal and banner together from the second visit', () => {
    const { html, storage } = renderBannerWithStorage([
      [BICIRADAR_WELCOME_MODAL_DISMISSED_STORAGE_KEY, '1'],
      [FEEDBACK_VISIT_COUNT_STORAGE_KEY, '1'],
    ]);

    expect(html).toContain('¿Cómo va BiciDashboard?');
    expect(html).toContain('Me gusta');
    expect(html).toContain('No me gusta');
    expect(html).toContain('Cerrar dialogo de feedback');
    expect(html).toContain('Cerrar banner de feedback');
    expect(html.match(/Dar feedback/g)?.length).toBe(1);
    expect(storage.get(FEEDBACK_VISIT_COUNT_STORAGE_KEY)).toBe('1');
  });

  it('closing the feedback modal leaves the banner eligible on following visits', () => {
    const { html } = renderBannerWithStorage([
      [BICIRADAR_WELCOME_MODAL_DISMISSED_STORAGE_KEY, '1'],
      [FEEDBACK_VISIT_COUNT_STORAGE_KEY, '2'],
      [FEEDBACK_MODAL_LAST_DISMISSED_VISIT_STORAGE_KEY, '2'],
    ]);

    expect(html).not.toContain('¿Cómo va BiciDashboard?');
    expect(html).toContain('Cerrar banner de feedback');
  });

  it('closing the feedback banner does not block the modal from reopening on schedule', () => {
    const { html } = renderBannerWithStorage([
      [BICIRADAR_WELCOME_MODAL_DISMISSED_STORAGE_KEY, '1'],
      [FEEDBACK_VISIT_COUNT_STORAGE_KEY, '6'],
      [FEEDBACK_MODAL_LAST_DISMISSED_VISIT_STORAGE_KEY, '2'],
      [FEEDBACK_BANNER_DISMISSED_STORAGE_KEY, '1'],
    ]);

    expect(html).toContain('¿Cómo va BiciDashboard?');
    expect(html).not.toContain('Cerrar banner de feedback');
  });

  it('builds a tracked CTA event for the BiciRadar banner link', () => {
    expect(
      buildBiciRadarTrackingEvent({
        routeKey: 'dashboard_home',
        surface: 'banner',
        action: 'open',
      })
    ).toEqual({
      name: 'cta_click',
      payload: {
        surface: 'dashboard',
        route_key: 'dashboard_home',
        source: 'biciradar_banner',
        module: 'global_banner',
        cta_id: 'biciradar_open',
        destination: 'biciradar_web',
        is_external: true,
      },
    });
  });

  it('builds distinct dismiss events for every BiciRadar modal close path', () => {
    expect(
      buildBiciRadarTrackingEvent({
        routeKey: 'dashboard_home',
        surface: 'modal',
        action: 'dismiss_button',
      })
    ).toEqual({
      name: 'cta_click',
      payload: {
        surface: 'dashboard',
        route_key: 'dashboard_home',
        source: 'biciradar_modal',
        module: 'global_modal',
        cta_id: 'biciradar_dismiss_button',
        destination: 'dismiss_button',
        is_external: false,
      },
    });

    expect(
      buildBiciRadarTrackingEvent({
        routeKey: 'dashboard_home',
        surface: 'modal',
        action: 'dismiss_icon',
      }).payload?.cta_id
    ).toBe('biciradar_dismiss_icon');

    expect(
      buildBiciRadarTrackingEvent({
        routeKey: 'dashboard_home',
        surface: 'modal',
        action: 'dismiss_overlay',
      }).payload?.cta_id
    ).toBe('biciradar_dismiss_overlay');

    expect(
      buildBiciRadarTrackingEvent({
        routeKey: 'dashboard_home',
        surface: 'modal',
        action: 'dismiss_escape',
      }).payload?.cta_id
    ).toBe('biciradar_dismiss_escape');
  });
});
