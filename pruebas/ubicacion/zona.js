// Posición y precisión en metros según el navegador. El radio es el de la zona,
// no un margen adicional para compensar la señal de los interiores.
export const radios = [25, 50, 100, 200];
export const claveZona = 'prueba-geo-circulo-zona-1';

export function puntoValido(p) {
  return (
    !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180
  );
}
export function zonaValida(z) {
  return puntoValido(z) && radios.includes(z.radio);
}
export function numero(entrada) {
  const valor = entrada.trim().replace('−', '-').replace(',', '.');
  return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(valor) ? Number(valor) : NaN;
}
export function distancia(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
export function posicion(lectura, ahora = Date.now()) {
  const c = lectura?.coords;
  const p = { lat: c?.latitude, lon: c?.longitude, precision: c?.accuracy, fecha: lectura?.timestamp };
  // El emulador de WebKit también puede entregar la marca en microsegundos.
  // Normalizar antes de exigir la misma antigüedad máxima en ambos motores.
  if (Number.isFinite(p.fecha) && p.fecha > 1e14) p.fecha /= 1000;
  if (
    !puntoValido(p) ||
    !Number.isFinite(p.precision) ||
    p.precision <= 0 ||
    !Number.isFinite(p.fecha) ||
    p.fecha < ahora - 15000 ||
    p.fecha > ahora + 1000
  )
    return null;
  return p;
}
export function comprobar(zona, p) {
  if (!zonaValida(zona) || !puntoValido(p) || !Number.isFinite(p.precision) || p.precision <= 0)
    return { estado: 'error' };
  const d = distancia(zona, p);
  const estado = d + p.precision <= zona.radio ? 'dentro' : d - p.precision > zona.radio ? 'fuera' : 'imprecisa';
  return { estado, distancia: d, precision: p.precision };
}
