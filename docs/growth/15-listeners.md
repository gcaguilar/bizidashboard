# Listeners de proceso en Vitest

Fecha: 2026-12-30

## Diagnóstico

El aviso solo aparece al ejecutar Vitest, no al arrancar los procesos reales:

```text
MaxListenersExceededWarning: Possible EventEmitter memory leak detected.
11 SIGTERM listeners added to [process]. MaxListeners is 10.
    at _addListener (node:events:593:7)
    at process.addListener (node:events:616:10)
    at src/jobs/standalone.ts:148:9
    at async VitestModuleEvaluator._runInlinedModule (...)

MaxListenersExceededWarning: Possible EventEmitter memory leak detected.
11 SIGINT listeners added to [process]. MaxListeners is 10.
    at src/jobs/standalone.ts:153:9
    at async VitestModuleEvaluator._runInlinedModule (...)
```

Se reprodujo con trazas y una URL local ficticia, sin tocar producción:

```bash
DATABASE_URL='postgresql://test:test@127.0.0.1:5432/bizi_test_fake' \
NODE_OPTIONS='--trace-warnings' npx vitest run tests/jobs/standalone.test.ts
```

Causa: `src/jobs/standalone.ts` registra `SIGTERM` y `SIGINT` en el nivel superior
del módulo (líneas 148 y 153). `tests/jobs/standalone.test.ts` reinicia el registro
de módulos con `vi.resetModules()` antes de cada prueba y vuelve a importar
`@/jobs/standalone`, por lo que cada prueba añade dos listeners nuevos al `process`
compartido del worker. Al superar los 10 listeners por señal, Node emite el aviso.
La suite completa solo produjo esos dos avisos, ambos con origen en
`src/jobs/standalone.ts`.

`src/jobs/social-standalone.ts` repite el mismo patrón en las líneas 275-276, pero
ningún test lo importa actualmente y no participa en el aviso observado. Los
entrypoints de producción (`ops/start-jobs.mjs` y `scripts/start-social.mjs`)
registran sus señales una sola vez por proceso.

## Corrección aplicada

En `tests/jobs/standalone.test.ts` se toma una instantánea de los listeners de
`SIGINT` y `SIGTERM` antes de cada prueba y, al terminar, se eliminan únicamente
los listeners añadidos durante esa prueba:

- No se usa `setMaxListeners`, `process.removeAllListeners` ni se silencia el aviso.
- Los listeners previos del proceso (Vitest u otros) se conservan.
- El código de producción no cambia: `src/jobs/standalone.ts` sigue registrando
  sus manejadores y ejecutando `shutdownJobs()` y `process.exit(0)` al recibir
  una señal real.

`tests/growth-listeners.test.ts` cubre el comportamiento de las señales y la
limpieza:

- Cada listener nuevo de `SIGINT` y `SIGTERM` ejecuta una vez los `stop*` de los
  trabajos y llama a `process.exit(0)`.
- Doce ciclos de reinicio de módulos e importación con limpieza mantienen constante
  el número de listeners y conservan un listener preexistente.

## Pruebas ejecutadas

```bash
DATABASE_URL='postgresql://test:test@127.0.0.1:5432/bizi_test_fake' \
NODE_OPTIONS='--trace-warnings' \
npx vitest run tests/jobs/standalone.test.ts tests/growth-listeners.test.ts
```

Resultado: 2 archivos correctos, 12 pruebas correctas, sin avisos de listeners.

Suite completa con la misma URL ficticia y `--trace-warnings`: 267 archivos
correctos y 1 omitido; 1677 pruebas correctas y 9 omitidas; sin
`MaxListenersExceededWarning`. La ejecución previa al cambio (264 archivos y
1660 pruebas) fue la que mostró los dos avisos con traza.

## Límites

- `src/jobs/standalone.ts` queda fuera del alcance permitido de este cambio. Su
  registro de señales en nivel superior sigue existiendo; cualquier futuro test
  que lo reimporte repetidamente sin limpiar listeners podría reproducir el aviso.
- Una solución de origen más robusta sería extraer el registro a un módulo con
  función de alta/baja explícita o registro idempotente, y aplicarlo también a
  `src/jobs/social-standalone.ts`. No se hizo para no modificar producción ni
  archivos compartidos fuera del alcance.
- No se ejecutaron build ni commit. No se accedió a ninguna base de datos real.
