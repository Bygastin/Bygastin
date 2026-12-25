/* Ruta de Papá Noel: llega a cada lugar cuando ahí empieza el 25 de diciembre.
   Sin DOM, para poder probarla con Node. */
(function (root) {
  'use strict';
  const MIN = 60000, HOUR = 60 * MIN;

  const HOME = { name: 'Rovaniemi', country: 'Finlandia', lat: 66.5436, lng: 25.8473,
    line: 'En casa, con los pies cerca de la estufa. Los renos ya cenaron.' };

  // [lugar, país, lat, lng, horas respecto de UTC en diciembre, lo que dice]
  const STOPS = [
    ['Kiritimati', 'Kiribati', 1.8721, -157.4278, 14, '¡Primera parada! Acá la Navidad empieza antes que en ningún lado.'],
    ['Auckland', 'Nueva Zelanda', -36.8485, 174.7633, 13, 'Pleno verano y yo con este abrigo de lana.'],
    ['Suva', 'Fiyi', -18.1248, 178.4501, 12, 'No hay chimeneas. Entro por la ventana, con permiso.'],
    ['Sídney', 'Australia', -33.8688, 151.2093, 11, 'Un canguro miró feo a Rodolfo. Todo bajo control.'],
    ['Brisbane', 'Australia', -27.4698, 153.0251, 10, 'Me dejaron una bebida fría. Qué gente sabia.'],
    ['Tokio', 'Japón', 35.6762, 139.6503, 9, '¿En qué piso me dijeron? ¿En el 43?'],
    ['Seúl', 'Corea del Sur', 37.5665, 126.978, 9, 'Hace frío de verdad. Por fin el abrigo sirve.'],
    ['Manila', 'Filipinas', 14.5995, 120.9842, 8, 'Acá empiezan a festejar en septiembre. Mis favoritos.'],
    ['Pekín', 'China', 39.9042, 116.4074, 8, 'Rodolfo quiso ver la muralla. Dos minutos, nada más.'],
    ['Bangkok', 'Tailandia', 13.7563, 100.5018, 7, 'El trineo esquivó tres tuk-tuks.'],
    ['Daca', 'Bangladés', 23.8103, 90.4125, 6, 'Mucha gente, poco lugar para estacionar un trineo.'],
    ['Nueva Delhi', 'India', 28.6139, 77.209, 5.5, 'Esta parada es a la media hora. Casi me la salteo.'],
    ['Dubái', 'Emiratos Árabes Unidos', 25.2048, 55.2708, 4, 'El trineo sobre arena también anda.'],
    ['Moscú', 'Rusia', 55.7558, 37.6173, 3, 'Nieve por todos lados. Los renos están contentos.'],
    ['Nairobi', 'Kenia', -1.2921, 36.8219, 3, 'Una jirafa me ayudó con el segundo piso.'],
    ['Helsinki', 'Finlandia', 60.1699, 24.9384, 2, 'Casi en casa. No, todavía no puedo parar.'],
    ['El Cairo', 'Egipto', 30.0444, 31.2357, 2, 'Las pirámides tampoco tienen chimenea. Ya revisé.'],
    ['Roma', 'Italia', 41.9028, 12.4964, 1, 'Alguien dejó panettone. Me demoro un poquito.'],
    ['Madrid', 'España', 40.4168, -3.7038, 1, 'Los Reyes me pidieron que no toque los zapatos.'],
    ['Lagos', 'Nigeria', 6.5244, 3.3792, 1, 'Hay música en la calle. Rodolfo está bailando.'],
    ['Londres', 'Reino Unido', 51.5072, -0.1276, 0, 'Al fin, chimeneas como corresponde.'],
    ['Dakar', 'Senegal', 14.7167, -17.4677, 0, 'Última parada en África continental. Ahora, a cruzar el mar.'],
    ['Praia', 'Cabo Verde', 14.933, -23.5133, -1, 'Estiro las piernas en una isla antes del Atlántico.'],
    ['Fernando de Noronha', 'Brasil', -3.8576, -32.4297, -2, 'Los delfines saludaron. Yo también.'],
    ['Buenos Aires', 'Argentina', -34.6037, -58.3816, -3, '¡Sigan comiendo turrón, que yo dejo esto y me voy!'],
    ['Montevideo', 'Uruguay', -34.9011, -56.1645, -3, 'Me convidaron un mate. No pude decir que no.'],
    ['São Paulo', 'Brasil', -23.5505, -46.6333, -3, 'Tantos edificios que Rodolfo pidió un mapa.'],
    ['Santiago', 'Chile', -33.4489, -70.6693, -3, 'La cordillera desde arriba es un regalo para mí.'],
    ['Caracas', 'Venezuela', 10.4806, -66.9036, -4, 'Me guardaron una hallaca para el camino.'],
    ['La Paz', 'Bolivia', -16.4897, -68.1193, -4, 'A esta altura el trineo casi no tiene que subir.'],
    ['Lima', 'Perú', -12.0464, -77.0428, -5, 'Chocolate caliente y panetón. Así sí se trabaja.'],
    ['Bogotá', 'Colombia', 4.711, -74.0721, -5, 'Llegué justo para la última novena.'],
    ['Nueva York', 'Estados Unidos', 40.7128, -74.006, -5, 'Estacioné en doble fila. Es un segundo.'],
    ['Ciudad de México', 'México', 19.4326, -99.1332, -6, 'Le pegué a una piñata sin querer. Había dulces.'],
    ['Denver', 'Estados Unidos', 39.7392, -104.9903, -7, 'La bolsa ya pesa bastante menos.'],
    ['Los Ángeles', 'Estados Unidos', 34.0522, -118.2437, -8, 'Me preguntaron si el disfraz era alquilado.'],
    ['Anchorage', 'Estados Unidos', 61.2181, -149.9003, -9, 'Los renos hicieron amigos. Me cuesta juntarlos.'],
    ['Honolulu', 'Estados Unidos', 21.3069, -157.8583, -10, 'Última entrega. ¡Feliz Navidad, y a dormir!'],
  ].map(([name, country, lat, lng, offset, line]) => ({ name, country, lat, lng, offset, line }));

  /* Los lugares que comparten huso se reparten el tiempo hasta el huso siguiente. */
  function schedule(year) {
    const midnight = (offset) => Date.UTC(year, 11, 25) - offset * HOUR;
    const offsets = [...new Set(STOPS.map((s) => s.offset))];
    const end = midnight(offsets[offsets.length - 1]) + HOUR;
    const stops = offsets.flatMap((offset, i) => {
      const group = STOPS.filter((s) => s.offset === offset);
      const from = midnight(offset);
      const to = i + 1 < offsets.length ? midnight(offsets[i + 1]) : end;
      return group.map((s, k) => ({ ...s, at: from + (k * (to - from)) / group.length }));
    });
    return { stops, start: stops[0].at, end };
  }

  /* index -1 = está en casa. nextAt es la hora de la próxima llegada. */
  function whereIs(now) {
    const year = new Date(now).getUTCFullYear();
    let trip = schedule(year);
    if (now < trip.start) return { index: -1, place: HOME, next: trip.stops[0], nextAt: trip.start, trip };
    if (now >= trip.end) {
      trip = schedule(year + 1);
      return { index: -1, place: HOME, next: trip.stops[0], nextAt: trip.start, trip };
    }
    let index = 0;
    while (index + 1 < trip.stops.length && trip.stops[index + 1].at <= now) index++;
    const next = trip.stops[index + 1] || HOME;
    return { index, place: trip.stops[index], next, nextAt: next.at || trip.end, trip };
  }

  function countdown(ms) {
    const min = Math.max(1, Math.ceil(ms / MIN));
    if (min < 60) return min + ' min';
    const h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return h + ' h' + (m ? ' ' + m + ' min' : '');
    const d = Math.floor(h / 24);
    return d + (d === 1 ? ' día' : ' días');
  }

  const embedUrl = (p, zoom) => `https://www.google.com/maps?q=${p.lat},${p.lng}&z=${zoom}&hl=es&output=embed`;
  const mapsUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

  const api = { HOME, STOPS, schedule, whereIs, countdown, embedUrl, mapsUrl };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Ruta = api;
})(this);
