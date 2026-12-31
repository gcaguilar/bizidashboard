import { createFileRoute } from '@tanstack/react-router'
import { buildSeoHead } from '@/lib/seo-head'
import { PageShell } from '@/components/layout/page-shell'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { appRoutes } from '@/lib/routes'
import { createRootBreadcrumbs } from '@/lib/breadcrumbs'
import { getInstanceConfig } from '@/lib/instance-config'
import { InteriorHeader, RelatedContent } from '@/components/layout/interior'

export const Route = createFileRoute('/privacidad')({
  head: () =>
    (() => {
      const { brandName: brand } = getInstanceConfig()
      return buildSeoHead({
        title: `Política de privacidad | ${brand}`,
        description: `Qué datos trata ${brand}, con qué proveedores, durante cuánto tiempo y cómo ejercer tus derechos.`,
        path: appRoutes.privacidad(),
        robots: 'noindex, follow',
      })
    })(),
  component: PrivacidadPage,
})

function PrivacidadPage() {
  const instance = getInstanceConfig()
  const providers = [
    process.env.POSTHOG_KEY ? 'PostHog (analítica, solo tras consentimiento)' : null,
    process.env.SENTRY_DSN || process.env.VITE_SENTRY_DSN ? 'Sentry (errores técnicos)' : null,
    instance.features.feedback && instance.links.feedbackUrl ? 'formulario de feedback configurado' : null,
    process.env.AUTH0_LOGIN_CLIENT_ID ? 'Auth0 (cuenta de desarrollador)' : null,
    process.env.RESEND_API_KEY ? 'Resend (correo de informes)' : null,
    process.env.NOMINATIM_BASE_URL || 'Nominatim (geocodificación)'
  ].filter(Boolean)
  const breadcrumbs = createRootBreadcrumbs({
    label: 'Privacidad',
    href: appRoutes.privacidad(),
  })
  const relatedLinks = [
    {
      href: appRoutes.avisoLegal(),
      label: 'Aviso legal',
      description: 'Titularidad, independencia y condiciones de uso.',
    },
    {
      href: appRoutes.contacto(),
      label: 'Contacto',
      description: 'Correcciones, prensa y colaboración.',
    },
    {
      href: appRoutes.faq(),
      label: 'Preguntas frecuentes',
      description: 'Respuestas sobre la red, los datos y el proyecto.',
    },
    {
      href: appRoutes.methodology(),
      label: 'Metodología',
      description: 'Cómo se calculan las métricas y los límites.',
    },
  ]

  return (
    <PageShell>
      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title="Política de privacidad"
        meta={<span className="ui-chip">Legal</span>}
        description="Última actualización: 20 de noviembre de 2026."
      />

      <section className="ui-section-card space-y-3 text-sm text-[var(--muted)]">
        <h2 className="text-xl font-black text-[var(--foreground)]">Quién es el responsable</h2>
        <p>
          El responsable del tratamiento es {instance.links.ownerName ?? 'el equipo de mantenimiento de esta instancia'}, al frente del proyecto independiente
          {instance.brandName}, con ámbito de actuación en {instance.cityName}. Puedes contactar a través de la
          página de{' '}
          <TrackedLink href={appRoutes.contacto()} className="text-[var(--primary)] underline underline-offset-2">
            contacto
          </TrackedLink>
          .
        </p>
        <p>
          {instance.brandName} no es el operador de {instance.systemName} ni presta el servicio de bicicleta pública.
          Para altas, abonos o incidencias del servicio, acude a la web oficial de {instance.systemName} {instance.cityName}.
        </p>
      </section>

      <section className="ui-section-card space-y-3 text-sm text-[var(--muted)]">
        <h2 className="text-xl font-black text-[var(--foreground)]">Qué datos tratamos</h2>
        <ul className="space-y-2">
          <li>
            <strong className="text-[var(--foreground)]">Navegación agregada.</strong> Si das tu
            consentimiento y solo si hay un proyecto de analítica configurado, medimos visitas y eventos de uso de forma
            anónima y agregada. No identificamos a los visitantes, no creamos perfiles publicitarios
            ni vendemos datos. No enviamos correos, nombres, teléfonos ni el contenido de búsquedas
            o formularios, y las URL se reducen a su ruta sin parámetros. El proveedor configurado puede deducir a partir de la
            IP una ubicación aproximada (país y ciudad) para las estadísticas de audiencia; no
            usamos esa ubicación para identificarte.
          </li>
          <li>
            <strong className="text-[var(--foreground)]">Errores técnicos.</strong> Sentry recibe
            información técnica del fallo (mensaje, traza, navegador y URL) para poder corregirlo.
            Puede incluir la IP y el identificador de la sesión técnica.
          </li>
          <li>
            <strong className="text-[var(--foreground)]">Formularios.</strong> Si hay un formulario de contacto o feedback configurado y envías datos,
            el proveedor correspondiente recibe lo que escribas para poder responderte.
          </li>
          <li>
            <strong className="text-[var(--foreground)]">Cuenta de desarrollador.</strong> Si inicias
            sesión para gestionar claves de API, Auth0 gestiona tu correo y la autenticación. No
            almacenamos tu contraseña.
          </li>
          <li>
            <strong className="text-[var(--foreground)]">Preferencias locales.</strong> El tema claro
            u oscuro y tus estaciones favoritas ("Mis estaciones", sin cuenta ni avisos) se guardan en el almacenamiento local de tu
            navegador; no se envían al servidor.
          </li>
        </ul>
      </section>

      <section className="ui-section-card space-y-3 text-sm text-[var(--muted)]">
        <h2 className="text-xl font-black text-[var(--foreground)]">Para qué y con qué base legal</h2>
        <ul className="space-y-2">
          <li>· Medir el uso del sitio y mejorarlo: consentimiento que puedes dar o retirar en cualquier momento desde «Preferencias de analítica» en el pie de página.</li>
          <li>· Corregir errores técnicos: interés legítimo en la seguridad y estabilidad del sitio.</li>
          <li>· Responder a tus mensajes: consentimiento al enviar el formulario o base contractual si eres usuario registrado.</li>
          <li>· Gestionar el acceso al área de desarrollador: ejecución de la relación de servicio.</li>
        </ul>
      </section>

      <section className="ui-section-card space-y-3 text-sm text-[var(--muted)]">
        <h2 className="text-xl font-black text-[var(--foreground)]">Proveedores y transferencias</h2>
        <p>
          Para funcionar, el sitio puede apoyarse en los proveedores configurados por esta instancia: {providers.length > 0 ? providers.join(', ') : 'ningún proveedor externo de analítica o formularios'}.
          Los proveedores externos pueden tratar datos fuera del Espacio Económico Europeo con garantías contractuales adecuadas.
        </p>
        <p>
          La tipografía Inter se sirve desde el propio dominio, así que tu navegador no necesita
          contactar con Google Fonts para mostrarla.
        </p>
      </section>

      <section className="ui-section-card space-y-3 text-sm text-[var(--muted)]">
        <h2 className="text-xl font-black text-[var(--foreground)]">Conservación y derechos</h2>
        <p>
          Los datos de analítica se conservan de forma agregada. Los mensajes de contacto se guardan
          el tiempo necesario para responder y cerrar la consulta. Los datos de cuenta se conservan
          mientras la cuenta esté activa.
        </p>
        <p>
          Puedes solicitar acceso, rectificación, supresión, oposición, limitación o portabilidad
          escribiendo por los canales de contacto. También puedes reclamar ante la Agencia Española de
          Protección de Datos (AEPD).
        </p>
      </section>

      <section className="ui-section-card space-y-3 text-sm text-[var(--muted)]">
        <h2 className="text-xl font-black text-[var(--foreground)]">Cookies y preferencias</h2>
        <p>
          No usamos cookies publicitarias ni de seguimiento entre sitios. La analítica es
          opcional: no se carga ni envía ningún evento hasta que aceptas explícitamente el uso de
          analítica. Si la aceptas, el proveedor configurado guarda un identificador anónimo y tu decisión en el
          almacenamiento local del navegador. Si la rechazas o la revocas, no se envían eventos de
          uso y el sitio sigue funcionando igual.
        </p>
        <p>
          Si el área de desarrolladores está configurada, el proveedor de autenticación puede usar cookies técnicas necesarias para mantener la sesión. El resto del almacenamiento local se usa solo para
          tus preferencias (tema, estaciones favoritas y decisión de analítica).
        </p>
        <p>
          Puedes cambiar tu decisión en cualquier momento desde «Preferencias de analítica», en el
          pie de página.
        </p>
      </section>

      <RelatedContent links={relatedLinks} />
    </PageShell>
  )
}
