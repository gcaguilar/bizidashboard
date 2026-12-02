/** La experiencia Wrapped es fullscreen: no lleva la cabecera ni el pie del observatorio. */
export function isWrappedPath(pathname: string): boolean {
  return pathname === '/wrapped' || pathname.startsWith('/wrapped/');
}
