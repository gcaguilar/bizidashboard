import { afterEach, describe, expect, it } from 'vitest';
import {
  buildTallyEmbedUrl,
  getFeedbackUrl,
  getNextVisitCount,
  getStoredDismissedVisit,
  getStoredVisitCount,
  isFeedbackEnabled,
  resolveFeedbackModalState,
  resolveFeedbackBannerVariant,
  FEEDBACK_MODAL_REAPPEAR_INTERVAL,
  resolveInitialFeedbackModalState,
} from '@/lib/feedback';

describe('feedback helpers', () => {
  const originalFeedbackUrl = process.env.NEXT_PUBLIC_FEEDBACK_URL;
  const originalFeedbackUrlV2 = process.env.FEEDBACK_URL;

  afterEach(() => {
    if (originalFeedbackUrl === undefined) {
      delete process.env.NEXT_PUBLIC_FEEDBACK_URL;
    } else {
      process.env.NEXT_PUBLIC_FEEDBACK_URL = originalFeedbackUrl;
    }
    if (originalFeedbackUrlV2 === undefined) {
      delete process.env.FEEDBACK_URL;
    } else {
      process.env.FEEDBACK_URL = originalFeedbackUrlV2;
    }
  });

  it('normalizes stored visit counts and computes the next visit', () => {
    expect(getStoredVisitCount(null)).toBe(0);
    expect(getStoredVisitCount('')).toBe(0);
    expect(getStoredVisitCount('3')).toBe(3);
    expect(getStoredVisitCount('-1')).toBe(0);
    expect(getStoredDismissedVisit(null)).toBeNull();
    expect(getStoredDismissedVisit('')).toBeNull();
    expect(getStoredDismissedVisit('3')).toBe(3);
    expect(getNextVisitCount(null)).toBe(1);
    expect(getNextVisitCount('1')).toBe(2);
  });

  it('resolves biciradar, feedback and hidden banner states deterministically', () => {
    expect(
      resolveFeedbackBannerVariant({
        visitCount: 1,
        biciradarDismissed: false,
        feedbackDismissed: false,
      })
    ).toBe('biciradar');

    expect(
      resolveFeedbackBannerVariant({
        visitCount: 2,
        biciradarDismissed: true,
        feedbackDismissed: false,
      })
    ).toBe('feedback');

    expect(
      resolveFeedbackBannerVariant({
        visitCount: 4,
        biciradarDismissed: false,
        feedbackDismissed: true,
      })
    ).toBe('hidden');
  });

  it('opens the feedback modal from the second visit when it was never dismissed', () => {
    expect(
      resolveFeedbackModalState({
        visitCount: 1,
        lastDismissedVisit: null,
      })
    ).toEqual({
      isEligible: false,
      isOpen: false,
      lastDismissedVisit: null,
      visitCount: 1,
    });

    expect(
      resolveFeedbackModalState({
        visitCount: 2,
        lastDismissedVisit: null,
      })
    ).toEqual({
      isEligible: true,
      isOpen: true,
      lastDismissedVisit: null,
      visitCount: 2,
    });
  });

  it('keeps the feedback modal closed between dismissals and reopens it after five visits', () => {
    expect(
      resolveFeedbackModalState({
        visitCount: 6,
        lastDismissedVisit: 2,
      }).isOpen
    ).toBe(false);

    expect(
      resolveFeedbackModalState({
        visitCount: 2 + FEEDBACK_MODAL_REAPPEAR_INTERVAL,
        lastDismissedVisit: 2,
      }).isOpen
    ).toBe(true);
  });

  it('falls back safely when feedback modal storage access throws', () => {
    expect(
      resolveInitialFeedbackModalState(4, () => {
        throw new Error('storage blocked');
      })
    ).toEqual({
      isEligible: true,
      isOpen: true,
      lastDismissedVisit: null,
      visitCount: 4,
    });
  });

  it('stays disabled by default and allows env overrides', () => {
    process.env.NEXT_PUBLIC_FEEDBACK_URL = '';
    delete process.env.FEEDBACK_URL;
    expect(getFeedbackUrl()).toBeNull();
    expect(isFeedbackEnabled()).toBe(false);

    process.env.NEXT_PUBLIC_FEEDBACK_URL = 'https://example.com/form';
    expect(getFeedbackUrl()).toBe('https://example.com/form');
    expect(isFeedbackEnabled()).toBe(true);
  });

  it('builds an embeddable tally URL and forwards the rating context', () => {
    const tallyUrl = 'https://tally.so/r/ZjRAXz';
    expect(buildTallyEmbedUrl(tallyUrl)).toBe(
      'https://tally.so/embed/ZjRAXz?alignLeft=1&hideTitle=1&transparentBackground=1'
    );

    expect(
      buildTallyEmbedUrl(tallyUrl, {
        rating: 'negative',
        source: 'dashboard_header',
      })
    ).toBe(
      'https://tally.so/embed/ZjRAXz?alignLeft=1&hideTitle=1&transparentBackground=1&rating=negative&source=dashboard_header'
    );

    expect(buildTallyEmbedUrl('https://tally.so/embed/ZjRAXz')).toBe(
      'https://tally.so/embed/ZjRAXz?alignLeft=1&hideTitle=1&transparentBackground=1'
    );
  });

  it('does not embed non-tally feedback providers', () => {
    expect(buildTallyEmbedUrl('https://example.com/form')).toBeNull();
    expect(buildTallyEmbedUrl(null)).toBeNull();
    expect(buildTallyEmbedUrl('')).toBeNull();
  });
});
