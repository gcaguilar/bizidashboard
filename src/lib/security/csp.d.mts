export type SecurityEnvironment = Record<string, string | undefined>;

export type ExternalServiceConfig = {
  posthogKey: string;
  posthogHost: string;
  posthogAssetOrigin: string;
  sentryDsn: string;
  feedbackUrl: string;
  feedbackOrigin: string;
  mapOrigins: string[];
};

export function resolveExternalServiceConfig(
  env?: SecurityEnvironment
): ExternalServiceConfig;

export function buildContentSecurityPolicy(
  env?: SecurityEnvironment
): string;

export function getContentSecurityPolicyHeader(
  env?: SecurityEnvironment
): 'Content-Security-Policy' | 'Content-Security-Policy-Report-Only';
