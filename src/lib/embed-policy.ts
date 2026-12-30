import * as cspModule from './security/csp.mjs';

export type EmbedEnv = Record<string, string | undefined>;

export type EmbedFrameHeaders = {
  isEmbedPath: boolean;
  allowEmbedding: boolean;
  frameAncestors: string[];
  xFrameOptions: 'DENY' | null;
  contentSecurityPolicy: string | null;
};

type EmbedPolicyModule = {
  resolveEmbedFrameAncestors: (env?: EmbedEnv) => string[];
  isValidEmbedPath: (pathname: string) => boolean;
  buildEmbedContentSecurityPolicy: (env?: EmbedEnv) => string;
  resolveEmbedFrameHeaders: (pathname: string, env?: EmbedEnv) => EmbedFrameHeaders;
  getContentSecurityPolicyHeader: (env?: EmbedEnv) => string;
};

const policy = cspModule as unknown as EmbedPolicyModule;

export function resolveEmbedFrameAncestors(env: EmbedEnv = process.env): string[] {
  return policy.resolveEmbedFrameAncestors(env);
}

export function isValidEmbedPath(pathname: string): boolean {
  return policy.isValidEmbedPath(pathname);
}

export function buildEmbedContentSecurityPolicy(env: EmbedEnv = process.env): string {
  return policy.buildEmbedContentSecurityPolicy(env);
}

export function resolveEmbedFrameHeaders(
  pathname: string,
  env: EmbedEnv = process.env,
): EmbedFrameHeaders {
  return policy.resolveEmbedFrameHeaders(pathname, env);
}

export function getContentSecurityPolicyHeader(env: EmbedEnv = process.env): string {
  return policy.getContentSecurityPolicyHeader(env);
}
