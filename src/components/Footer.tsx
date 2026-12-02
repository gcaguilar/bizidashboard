'use client'

import { useEffect, useState } from 'react'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { openAnalyticsPreferences } from '@/lib/analytics'
import { appRoutes } from '@/lib/routes'
import { INSTAGRAM_URL } from '@/lib/social-profiles'
import { FOOTER_LEGAL_ITEMS, FOOTER_NAV_GROUPS } from '@/lib/public-navigation'
import { formatDateLabel } from '@/lib/format'
import { translateNavLabel } from '@/lib/i18n/nav-labels'
import { useT } from '@/lib/i18n/use-locale'
import type { FooterData } from '@/server-functions/footer'

const GITHUB_REPO = 'https://github.com/gcaguilar/bizidashboard'

export default function Footer({ footerData }: { footerData: FooterData | undefined }) {
  const { locale, t } = useT()
  const [lastUpdatedIso, setLastUpdatedIso] = useState<string | null>(null)
  const version = footerData?.version ?? null

  useEffect(() => {
    let cancelled = false

    fetch(appRoutes.api.status())
      .then((response) => response.json())
      .then((data: { quality?: { freshness?: { lastUpdated?: string | null } } }) => {
        const timestamp = data?.quality?.freshness?.lastUpdated
        if (!cancelled && typeof timestamp === 'string' && timestamp.length > 0) {
          setLastUpdatedIso(timestamp)
        }
      })
      .catch(() => {
        // Non-critical footer metadata must not break the page.
      })

    return () => {
      cancelled = true
    }
  }, [])

  const lastUpdated = lastUpdatedIso ? formatDateLabel(lastUpdatedIso) : null

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--background)] py-8">
      <div className="mx-auto max-w-[1280px] px-4">
        <div className="flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-2">
            <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
              {FOOTER_NAV_GROUPS[0].map(link => (
                <TrackedLink key={link.href} href={link.href} ctaEvent={{ source: 'footer', ctaId: link.ctaId, destination: link.ctaId, sourceRole: 'utility', destinationRole: 'hub', transitionKind: 'within_public' }} className="hover:text-[var(--foreground)] transition">
                  {translateNavLabel(locale, link)}
                </TrackedLink>
              ))}
            </nav>
            {FOOTER_NAV_GROUPS.slice(1).map((group, index) => (
              <nav key={index} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                {group.map(link => (
                  <TrackedLink key={link.href} href={link.href} ctaEvent={{ source: 'footer', ctaId: link.ctaId, destination: link.ctaId, sourceRole: 'utility', destinationRole: 'hub', transitionKind: 'within_public' }} className="hover:text-[var(--foreground)] transition">
                    {translateNavLabel(locale, link)}
                  </TrackedLink>
                ))}
              </nav>
            ))}
            <nav aria-label={t('nav.legalAriaLabel')} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
              {FOOTER_LEGAL_ITEMS.map(link => (
                <TrackedLink key={link.href} href={link.href} ctaEvent={{ source: 'footer', ctaId: link.ctaId, destination: link.ctaId, sourceRole: 'utility', destinationRole: 'hub', transitionKind: 'within_public' }} className="hover:text-[var(--foreground)] transition">
                  {translateNavLabel(locale, link)}
                </TrackedLink>
              ))}
              {footerData?.posthog ? (
                <button type="button" onClick={openAnalyticsPreferences} className="hover:text-[var(--foreground)] transition">
                  {t('consent.footer.preferences')}
                </button>
              ) : null}
            </nav>
          </div>

          <div className="text-xs text-[var(--muted)] text-center space-y-1">
            {lastUpdated && <p>{t('footer.lastSample', { date: lastUpdated })}</p>}
            <p>
              {t('footer.openDataVia')}{' '}
              <TrackedLink href={appRoutes.developers()} ctaEvent={{ source: 'footer', ctaId: 'api_public', destination: 'api', sourceRole: 'utility', destinationRole: 'hub', transitionKind: 'within_public' }} className="hover:text-[var(--foreground)] transition underline underline-offset-2">
                {t('footer.publicApi')}
              </TrackedLink>
            </p>
            {version && (
              <p className="text-[10px] text-[var(--muted)]">
                {t('footer.build')}{' '}
                <a
                  href={`${GITHUB_REPO}/commit/${version.gitSha}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono underline hover:text-[var(--foreground)]"
                >
                  {version.gitSha.substring(0, 7)}
                </a>
                {version.buildDate && <> · {formatDateLabel(version.buildDate)}</>}
              </p>
            )}
            <p>
              {t('footer.madeWith')}{' '}
              <a
                href="https://www.linkedin.com/in/guillermocastella/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-[var(--foreground)]"
              >
                Guillermo Castella
              </a>
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--muted)]">
            <a
              href={GITHUB_REPO}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--foreground)] transition"
            >
              GitHub
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--foreground)] transition"
            >
              Instagram
            </a>
            <a
              href={appRoutes.wrapped()}
              className="font-semibold text-[var(--primary)] hover:underline transition"
            >
              Bizi Wrapped 2026
            </a>
            <a
              href={`${GITHUB_REPO}/issues`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--foreground)] transition"
            >
              {t('footer.reportIssue')}
            </a>
          </div>

          <p className="text-xs text-[var(--muted)]">
            {t('footer.tagline')}
          </p>
        </div>
      </div>
    </footer>
  )
}
