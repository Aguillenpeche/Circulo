import {getStore} from '@netlify/blobs';
import {responder} from '../../servicio/version.mjs';

export default async function (request) {
  return responder(request, () => getStore({ name: 'avisos-circulo', consistency: 'strong' }));
}
export const config = {
  path: '/api/version',
  rateLimit: {action:'rate_limit', aggregateBy:'ip', windowLimit:300, windowSize:60}
};
