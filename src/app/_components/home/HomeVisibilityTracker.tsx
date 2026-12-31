'use client';

import { useEffect, useRef } from 'react';
import {
  buildHomeSectionViewEvent,
  trackEvent,
  useAnalyticsConsent,
} from '@/lib/analytics';

type HomeSectionKey =
  | 'hero'
  | 'status'
  | 'favorites'
  | 'map'
  | 'diagnosis'
  | 'featured_insight'
  | 'explore'
  | 'districts'
  | 'activity_trend'
  | 'latest_report'
  | 'open_data'
  | 'faq';

type HomeSectionDescriptor = {
  key: HomeSectionKey;
  selector: string;
};

/**
 * Real DOM anchors of the sections implemented on the home page. They rely on
 * existing accessible labels / ids / classes so no section component needs
 * markup changes. `explore` is the only unlabelled `.ui-section-card` block;
 * the rest carry either `aria-labelledby` or `data-section`.
 */
const HOME_SECTION_SELECTORS: ReadonlyArray<HomeSectionDescriptor> = [
  { key: 'hero', selector: 'section.ui-page-hero[aria-label]' },
  { key: 'status', selector: 'section[aria-labelledby="home-status-reading-title"]' },
  { key: 'favorites', selector: 'section[aria-labelledby="home-favorites-title"]' },
  { key: 'map', selector: '#home-live-map[data-home-map]' },
  { key: 'diagnosis', selector: 'div[class~="@container"][class~="ui-section-card"]' },
  { key: 'featured_insight', selector: 'section[aria-labelledby="home-insight-title"]' },
  {
    key: 'explore',
    selector: 'section.ui-section-card:not([aria-labelledby]):not([data-section])',
  },
  { key: 'districts', selector: 'section[aria-labelledby="home-districts-title"]' },
  {
    key: 'activity_trend',
    selector: 'section[aria-labelledby="home-activity-trend-title"], section[data-section="home-activity-trend"]',
  },
  { key: 'latest_report', selector: 'section[aria-labelledby="home-latest-report-title"]' },
  { key: 'open_data', selector: 'section[aria-labelledby="home-open-data-title"]' },
  { key: 'faq', selector: 'section[aria-labelledby="home-faq-title"]' },
];

/** MapLibre mutates its subtree frequently; never rescan sections for it. */
const MAP_SUBTREE_SELECTOR =
  '[data-home-map], .home-live-map, .maplibregl-map, .maplibregl-canvas-container, canvas';
const MAP_SECTION_SELECTOR = '#home-live-map[data-home-map]';

type ObservedSection = {
  key: HomeSectionKey;
  element: Element;
};

function collectHomeSections(): ObservedSection[] {
  const sections: ObservedSection[] = [];
  const seenKeys = new Set<HomeSectionKey>();

  for (const { key, selector } of HOME_SECTION_SELECTORS) {
    if (seenKeys.has(key)) {
      continue;
    }

    const element = document.querySelector(selector);
    if (!element) {
      continue;
    }

    seenKeys.add(key);
    sections.push({ key, element });
  }

  return sections;
}

function getMissingSectionSelectors(
  trackedSections: ReadonlySet<HomeSectionKey>,
  pendingKeys: ReadonlySet<HomeSectionKey>,
): string[] {
  return HOME_SECTION_SELECTORS.filter(
    ({ key }) => !trackedSections.has(key) && !pendingKeys.has(key),
  ).map(({ selector }) => selector);
}

function addedNodeCouldContainSection(
  node: Node,
  missingSelectors: ReadonlyArray<string>,
): boolean {
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return false;
  }

  const element = node as Element;

  if (element.matches(MAP_SECTION_SELECTOR)) {
    return true;
  }

  // Ignore map internals before testing section selectors: this is the hot
  // path during live station updates and map rendering.
  if (element.closest(MAP_SUBTREE_SELECTOR)) {
    return false;
  }

  return missingSelectors.some(
    (selector) => element.matches(selector) || element.querySelector(selector) !== null,
  );
}

function mutationMayAddHomeSection(
  records: MutationRecord[],
  missingSelectors: ReadonlyArray<string>,
): boolean {
  if (missingSelectors.length === 0) {
    return false;
  }

  for (const record of records) {
    for (const node of Array.from(record.addedNodes)) {
      if (addedNodeCouldContainSection(node, missingSelectors)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Tracks which main home sections entered the viewport during this visit.
 *
 * - Only emits with analytics consent granted.
 * - Emits at most once per section and visit.
 * - Discovers sections already present and deferred/lazy ones added later via
 *   a narrowly filtered MutationObserver.
 * - Emits the dedicated `home_section_view` event with a whitelisted section
 *   token, so page views and briefing metrics stay accurate.
 * - Never reads or sends queries, URLs or locations.
 */
export function HomeVisibilityTracker() {
  const consent = useAnalyticsConsent();
  const trackedSectionsRef = useRef<Set<HomeSectionKey>>(new Set());

  useEffect(() => {
    if (
      consent !== 'granted' ||
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const trackedSections = trackedSectionsRef.current;
    const pendingKeys = new Set<HomeSectionKey>();
    const sectionByElement = new Map<Element, ObservedSection>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }

          const section = sectionByElement.get(entry.target);
          if (!section || trackedSections.has(section.key)) {
            continue;
          }

          trackedSections.add(section.key);
          pendingKeys.delete(section.key);
          sectionByElement.delete(entry.target);
          observer.unobserve(entry.target);
          trackEvent(
            buildHomeSectionViewEvent({
              surface: 'public',
              routeKey: 'home',
              section: section.key,
            }),
          );
        }
      },
      { threshold: 0.25 },
    );

    const observeNewSections = () => {
      for (const section of collectHomeSections()) {
        if (trackedSections.has(section.key) || pendingKeys.has(section.key)) {
          continue;
        }

        pendingKeys.add(section.key);
        sectionByElement.set(section.element, section);
        observer.observe(section.element);
      }
    };

    observeNewSections();

    const mutationObserver =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver((records) => {
            const missingSelectors = getMissingSectionSelectors(
              trackedSections,
              pendingKeys,
            );
            if (mutationMayAddHomeSection(records, missingSelectors)) {
              observeNewSections();
            }
          });

    mutationObserver?.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      mutationObserver?.disconnect();
    };
  }, [consent]);

  return null;
}
