import { defineArea } from './define';

/**
 * Shared interior layout copy (`src/components/layout/interior/**`).
 * Page-specific copy stays in each route area; this area only holds labels
 * owned by the reusable interior primitives.
 */
export const interiorMessages = defineArea({
  es: {
    'interior.related.title': 'Contenido relacionado',
  },
  en: {
    'interior.related.title': 'Related content',
  },
});
