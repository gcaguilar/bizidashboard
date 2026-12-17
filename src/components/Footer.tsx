'use client'

import { useEffect, useState } from 'react'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { openAnalyticsPreferences } from '@/lib/analytics'
import { appRoutes } from '@/lib/routes'
import { FOOTER_LEGAL_ITEMS, FOOTER_NAV_GROUPS, type PublicNavItem } from '@/lib/public-navigation'
import { formatDateLabel } from '@/lib/format'
import { translateNavLabel } from '@/lib/i18n/nav-labels'
import { useT } from '@/lib/i18n/use-locale'
import { useInstanceConfig } from '@/lib/instance-context'
import type { FooterData } from '@/server-functions/footer'

function isFooterLinkVisible(link: PublicNavItem, config: ReturnType<typeof useInstanceConfig>): boolean {
  if (link.id === 'biciradar') return config.features.biciradarPromo
  if (link.id === 'mcp') return config.features.mcp
  if (link.id === 'barrios') return Boolean(config.districts)
  return true
}

export default function Footer({ footerData }: { footerData: FooterData | undefined }) {
  const { locale, t } = useT()
  const instance = footerData?.instance
  const contextInstance = useInstanceConfig()
  const config = instance ?? contextInstance
  const [lastUpdatedIso, setLastUpdatedIso] = useState<string | null>(null)
  const version = footerData?.version ?? null
  const visibleGroups = FOOTER_NAV_GROUPS.map((group) =>
    group.filter((link) => isFooterLinkVisible(link, config))
  ).filter((group) => group.length > 0)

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
  const repositoryUrl = config.links.repositoryUrl
  const instagramUrl = config.links.instagramUrl

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--background)] py-8">
      <div className="mx-auto max-w-[1280px] px-4">
        <div className="flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-2">
            {visibleGroups.map((group, index) => (
              <nav key={index} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                {group.map((link) => (
                  <TrackedLink key={link.href} href={link.href} ctaEvent={{ source: 'footer', ctaId: link.ctaId, destination: link.ctaId, sourceRole: 'utility', destinationRole: 'hub', transitionKind: 'within_public' }} className="hover:text-[var(--foreground)] transition">
                    {translateNavLabel(locale, link)}
                  </TrackedLink>
                ))}
              </nav>
            ))}
            <nav aria-label={t('nav.legalAriaLabel')} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[var(--border)] pt-2 text-xs text-[var(--muted)]">
              {FOOTER_LEGAL_ITEMS.map((link) => (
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
                {repositoryUrl ? (
                  <a
                    href={`${repositoryUrl}/commit/${version.gitSha}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono underline hover:text-[var(--foreground)]"
                  >
                    {version.gitSha.substring(0, 7)}
                  </a>
                ) : (
                  <span className="font-mono">{version.gitSha.substring(0, 7)}</span>
                )}
                {version.buildDate && <> · {formatDateLabel(version.buildDate)}</>}
              </p>
            )}
            {config.links.ownerName ? (
              <p>
                {t('footer.madeWith')}{' '}
                {config.links.ownerUrl ? (
                  <a
                    href={config.links.ownerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-[var(--foreground)]"
                  >
                    {config.links.ownerName}
                  </a>
                ) : (
                  <span>{config.links.ownerName}</span>
                )}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--muted)]">
            {repositoryUrl ? (
              <a
                href={repositoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--foreground)] transition"
              >
                GitHub
              </a>
            ) : null}
            {instagramUrl ? (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--foreground)] transition"
              >
                Instagram
              </a>
            ) : null}
            {config.features.wrapped ? (
              <a
                href={appRoutes.wrapped()}
                className="font-semibold text-[var(--primary)] hover:underline transition"
              >
                Bici Wrapped
              </a>
            ) : null}
            {repositoryUrl ? (
              <a
                href={`${repositoryUrl}/issues`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--foreground)] transition"
              >
                {t('footer.reportIssue')}
              </a>
            ) : null}
          </div>

          <p className="text-xs text-[var(--muted)]">
            {t('footer.tagline')}
          </p>
        </div>
      </div>
    </footer>
  )
}
