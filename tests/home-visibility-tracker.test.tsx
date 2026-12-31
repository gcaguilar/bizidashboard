// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { state, buildHomeSectionViewEventMock, trackEventMock } = vi.hoisted(() => ({
  state: { consent: 'unknown' as 'unknown' | 'granted' | 'denied' },
  buildHomeSectionViewEventMock: vi.fn(
    (input: { surface: 'public' | 'dashboard'; routeKey: string; section: string }) => ({
      name: 'home_section_view',
      payload: {
        surface: input.surface,
        route_key: input.routeKey,
        section: input.section,
      },
    }),
  ),
  trackEventMock: vi.fn(),
}));

vi.mock('@/lib/analytics', () => ({
  buildHomeSectionViewEvent: buildHomeSectionViewEventMock,
  trackEvent: trackEventMock,
  useAnalyticsConsent: () => state.consent,
}));

import { HomeVisibilityTracker } from '@/app/_components/home/HomeVisibilityTracker';

type ObserverInstance = {
  callback: IntersectionObserverCallback;
  elements: Element[];
  options: IntersectionObserverInit | undefined;
  disconnected: boolean;
  unobserve: (element: Element) => void;
};

let observers: ObserverInstance[] = [];

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly scrollMargin = '';
  readonly thresholds = [];
  readonly instance: ObserverInstance;

  constructor(
    callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.instance = {
      callback,
      elements: [],
      options,
      disconnected: false,
      unobserve: vi.fn((element: Element) => {
        this.instance.elements = this.instance.elements.filter((item) => item !== element);
      }) as (element: Element) => void,
    };
    observers.push(this.instance);
  }

  observe(element: Element): void {
    this.instance.elements.push(element);
  }

  unobserve(element: Element): void {
    this.instance.unobserve(element);
  }

  disconnect(): void {
    this.instance.disconnected = true;
    this.instance.elements = [];
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

const HOME_SECTIONS = (
  <>
    <section className="ui-page-hero" aria-label="Red en directo">
      <section aria-labelledby="home-favorites-title">Favoritas</section>
      <div id="home-live-map" data-home-map>
        Mapa
      </div>
    </section>
    <section className="ui-section-card" aria-labelledby="home-status-reading-title">
      Estado
    </section>
    <section className="ui-section-card" aria-labelledby="home-insight-title">
      Destacado
    </section>
    <section className="ui-section-card">Explora</section>
    <section className="ui-section-card" aria-labelledby="home-districts-title">
      Barrios
    </section>
    <div className="@container ui-section-card">Diagnóstico</div>
    <section
      className="ui-section-card"
      aria-labelledby="home-activity-trend-title"
      data-section="home-activity-trend"
    >
      Tendencia
    </section>
    <section className="ui-section-card" aria-labelledby="home-latest-report-title">
      Último informe
    </section>
    <section className="ui-section-card" aria-labelledby="home-open-data-title">
      Datos abiertos
    </section>
    <section className="ui-section-card" aria-labelledby="home-faq-title">
      FAQ
    </section>
  </>
);

function renderHome() {
  return render(
    <>
      {HOME_SECTIONS}
      <HomeVisibilityTracker />
    </>,
  );
}

function sectionKeyFromElement(element: Element): string {
  return (
    element.getAttribute('data-section') ||
    element.getAttribute('aria-labelledby') ||
    element.getAttribute('aria-label') ||
    element.id ||
    element.className
  );
}

function intersect(observer: ObserverInstance, elements: Element[]) {
  const entries = elements.map(
    (target) =>
      ({
        target,
        isIntersecting: true,
        intersectionRatio: 0.5,
      }) as IntersectionObserverEntry,
  );

  act(() => {
    observer.callback(entries, observer as unknown as IntersectionObserver);
  });
}

beforeEach(() => {
  state.consent = 'unknown';
  observers = [];
  trackEventMock.mockClear();
  buildHomeSectionViewEventMock.mockClear();
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('HomeVisibilityTracker', () => {
  it('renders nothing and does not observe without granted consent', () => {
    const { container } = renderHome();

    expect(container.querySelector('section')).not.toBeNull();
    expect(observers).toHaveLength(0);
    expect(trackEventMock).not.toHaveBeenCalled();

    cleanup();
    state.consent = 'denied';
    renderHome();

    expect(observers).toHaveLength(0);
    expect(trackEventMock).not.toHaveBeenCalled();
  });

  it('observes all implemented home sections through existing selectors', () => {
    state.consent = 'granted';
    renderHome();

    expect(observers).toHaveLength(1);
    const observer = observers[0];
    expect(observer.options).toEqual({ threshold: 0.25 });

    const keys = observer.elements.map(sectionKeyFromElement);
    expect(keys).toEqual(
      expect.arrayContaining([
        'Red en directo',
        'home-status-reading-title',
        'home-favorites-title',
        'home-live-map',
        '@container ui-section-card',
        'home-insight-title',
        'ui-section-card',
        'home-districts-title',
        'home-activity-trend',
        'home-latest-report-title',
        'home-open-data-title',
        'home-faq-title',
      ]),
    );
    expect(observer.elements).toHaveLength(12);
    expect(trackEventMock).not.toHaveBeenCalled();
  });

  it('emits one home_section_view per visible section without inflating page views', () => {
    state.consent = 'granted';
    renderHome();
    const observer = observers[0];
    const [hero, status] = observer.elements;

    intersect(observer, [hero, status]);
    expect(trackEventMock).toHaveBeenCalledTimes(2);
    expect(buildHomeSectionViewEventMock).toHaveBeenNthCalledWith(1, {
      surface: 'public',
      routeKey: 'home',
      section: 'hero',
    });
    expect(buildHomeSectionViewEventMock).toHaveBeenNthCalledWith(2, {
      surface: 'public',
      routeKey: 'home',
      section: 'status',
    });
    expect(trackEventMock).toHaveBeenCalledWith({
      name: 'home_section_view',
      payload: { surface: 'public', route_key: 'home', section: 'hero' },
    });

    intersect(observer, [hero]);
    expect(trackEventMock).toHaveBeenCalledTimes(2);

    const insight = observer.elements.find((element) =>
      element.closest('[aria-labelledby="home-insight-title"]'),
    );
    expect(insight).toBeDefined();
    intersect(observer, [insight!]);
    expect(trackEventMock).toHaveBeenCalledTimes(3);

    for (const [input] of buildHomeSectionViewEventMock.mock.calls) {
      expect(Object.keys(input).sort()).toEqual(['routeKey', 'section', 'surface']);
      expect(JSON.stringify(input)).not.toMatch(/[?&#@/\\]|alice|secret|location/i);
    }
  });

  it('discovers deferred sections added after mount via MutationObserver', async () => {
    state.consent = 'granted';
    render(<HomeVisibilityTracker />);

    expect(observers).toHaveLength(1);
    const observer = observers[0];
    expect(observer.elements).toHaveLength(0);

    const deferred = document.createElement('section');
    deferred.className = 'ui-section-card';
    deferred.setAttribute('aria-labelledby', 'home-latest-report-title');
    document.body.appendChild(deferred);

    await waitFor(() => expect(observer.elements).toContain(deferred));

    intersect(observer, [deferred]);
    expect(buildHomeSectionViewEventMock).toHaveBeenCalledWith({
      surface: 'public',
      routeKey: 'home',
      section: 'latest_report',
    });

    // Removing and re-adding the same section during the same visit does not
    // produce a second event.
    deferred.remove();
    document.body.appendChild(deferred);
    await new Promise((resolve) => setTimeout(resolve, 0));
    intersect(observer, [deferred]);
    expect(trackEventMock).toHaveBeenCalledTimes(1);
    deferred.remove();
  });

  it('ignores frequent mutations inside the map subtree without rescanning sections', async () => {
    state.consent = 'granted';
    const { container } = renderHome();
    const map = container.querySelector('#home-live-map');
    expect(map).not.toBeNull();

    const querySelectorSpy = vi.spyOn(document, 'querySelector');
    const mapEngine = document.createElement('div');
    mapEngine.className = 'maplibregl-canvas-container';
    const canvas = document.createElement('canvas');
    mapEngine.appendChild(canvas);
    map!.appendChild(mapEngine);
    map!.appendChild(document.createElement('span'));

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(querySelectorSpy).not.toHaveBeenCalled();
    querySelectorSpy.mockRestore();
  });

  it('starts observing when consent is granted after mount and disconnects on revoke or unmount', () => {
    const { rerender, unmount } = render(
      <>
        <div id="home-live-map" data-home-map>
          Mapa
        </div>
        <HomeVisibilityTracker />
      </>,
    );
    expect(observers).toHaveLength(0);

    state.consent = 'granted';
    rerender(
      <>
        <div id="home-live-map" data-home-map>
          Mapa
        </div>
        <HomeVisibilityTracker />
      </>,
    );
    expect(observers).toHaveLength(1);
    expect(observers[0].elements).toHaveLength(1);

    state.consent = 'denied';
    rerender(
      <>
        <div id="home-live-map" data-home-map>
          Mapa
        </div>
        <HomeVisibilityTracker />
      </>,
    );
    expect(observers[0].disconnected).toBe(true);

    state.consent = 'granted';
    rerender(
      <>
        <div id="home-live-map" data-home-map>
          Mapa
        </div>
        <HomeVisibilityTracker />
      </>,
    );
    expect(observers).toHaveLength(2);

    unmount();
    expect(observers[1].disconnected).toBe(true);
  });

  it('does nothing when IntersectionObserver is unavailable', () => {
    state.consent = 'granted';
    vi.stubGlobal('IntersectionObserver', undefined);

    renderHome();

    expect(trackEventMock).not.toHaveBeenCalled();
  });
});
