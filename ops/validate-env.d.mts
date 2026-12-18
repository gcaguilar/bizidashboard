/**
 * El entrypoint `ops/validate-env.mjs` se escribe en JS plano (lo consumen los
 * entrypoints `ops/` con Bun). Delega la validacion de instancia en
 * `parseInstanceConfig` para no duplicar reglas. Estas declaraciones permiten
 * que los tests TypeScript lo importen con tipos.
 */
export declare function validateProductionEnv(
  env?: Record<string, string | undefined>
): void
