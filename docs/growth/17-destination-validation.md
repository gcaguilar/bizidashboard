# Validación documental de destinos (OSM/Nominatim + GBFS oficial)

Fecha de verificación: **2026-12-30** (consultas realizadas con `node fetch`,
zona horaria UTC).

> **Alcance: verificación documental, no física.** No se ha realizado visita de
> campo ni trabajo sobre el terreno. Las coordenadas se han contrastado con
> OpenStreetMap/Nominatim y las estaciones con el feed GBFS oficial de Zaragoza;
> la comprobación sobre el terreno queda **pendiente**.

## 1. Fuentes consultadas

- **OpenStreetMap/Nominatim lookup**:
  `https://nominatim.openstreetmap.org/lookup?osm_ids=W23735099,R6158346,W24582484,R1352308,W42365048&format=jsonv2&addressdetails=1&extratags=1`
  (cabecera `User-Agent` identificando la validación). Se comprobó que cada
  objeto OSM existe, su tipo/etiquetas principales y que las coordenadas
  guardadas coinciden con las devueltas por Nominatim (7 decimales).
- **GBFS oficial de Zaragoza (v3.0)**:
  descubrimiento `https://zaragoza.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`
  y feed `station_information`
  `https://zaragoza.publicbikesystem.net/customer/gbfs/v3.0/station_information`.
  Última actualización del feed en la consulta: `2026-12-30T12:47:24Z`,
  276 estaciones en `data.stations`.
- **Cálculo de distancias**: haversine en línea recta (radio terrestre
  6.371.000 m), coherente con `haversineDistanceMeters` de
  `src/lib/destinations.ts`. No son distancias de recorrido ciclable ni peatonal.
- El conteo de estaciones dentro de radio puede variar con el feed GBFS si se
  añaden, mueven o retiran estaciones; los valores son una foto fija del
  2026-12-30.

## 2. Resultado por destino

Todos los objetos OSM consultados existen (HTTP 200) y corresponden al
equipamiento/espacio esperado. Las coordenadas almacenadas en `DESTINATIONS`
coinciden exactamente con el centro devuelto por Nominatim para el ID indicado.

| Slug | Lat / Lon | Objeto OSM | Distancia a estación más cercana | Nº estaciones en radio | Radio |
| --- | --- | --- | --- | --- | --- |
| `estacion-delicias` | `41.6587586, -0.9113239` | way 23735099 — Estación Zaragoza-Delicias (`building=train_station`) | 94,2 m — id `278`, `270- Delicias Autobuses` | 8 estaciones | 650 m |
| `campus-san-francisco` | `41.6421614, -0.9002304` | relation 6158346 — Campus San Francisco - Universidad de Zaragoza (`amenity=university`) | 268,7 m — id `76`, `50-S. J. Bosco: Universidad` | 18 estaciones | 750 m |
| `hospital-miguel-servet` | `41.6345573, -0.899798` | way 24582484 — Hospital Universitario Miguel Servet (`amenity=hospital`) | 152,3 m — id `91`, `109-H. Miguel Servet` | 7 estaciones | 650 m |
| `plaza-del-pilar` | `41.6562964, -0.878942` | relation 1352308 — Plaza de Nuestra Señora del Pilar (`highway=pedestrian`, `place=square`) | 138,9 m — id `113`, `33-Echegaray: El Pilar` | 8 estaciones | 550 m |
| `parque-grande` | `41.6331968, -0.8950924` | way 42365048 — Parque Grande José Antonio Labordeta (`leisure=park`) | 385,9 m — id `195`, `174- Octavio Toledo: Buenavista` | 11 estaciones | 800 m |

### Comprobación de límites OSM

Las coordenadas verificadas caen dentro del `boundingbox` de Nominatim de cada
objeto:

- `estacion-delicias`: lat 41.6574923–41.6600553, lon -0.9137901 a -0.9085589.
- `campus-san-francisco`: lat 41.6397129–41.6446344, lon -0.9067985 a -0.8959795.
- `hospital-miguel-servet`: lat 41.6334056–41.6357006, lon -0.9011363 a -0.8981526.
- `plaza-del-pilar`: lat 41.6551274–41.6574602, lon -0.8811911 a -0.8764149.
- `parque-grande`: lat 41.6286879–41.6377711, lon -0.9002843 a -0.8916910.

## 3. Revisión de radios (550–800 m)

Se calcularon recuentos de estaciones GBFS a distintos umbrales para valorar si
los radios actuales son razonables. **No se cambia ningún radio**: todos los
valores actuales tienen una justificación documental y se mantienen a la espera
de la comprobación sobre el terreno.

| Destino | ≤500 m | ≤550 m | ≤600 m | ≤650 m | ≤700 m | ≤750 m | ≤800 m | ≤1000 m | Valoración |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `estacion-delicias` | 5 | 6 | 6 | **8** | 11 | 13 | 13 | 17 | 650 m captura las estaciones del intercambiador y su entorno inmediato sin extenderse al salto de 700 m. |
| `campus-san-francisco` | 7 | 9 | 11 | 12 | 16 | **18** | 20 | 27 | El campus es un polígono grande con varios accesos; 750 m cubre su perímetro y facultades cercanas. Es el radio con más estaciones, coherente con la densidad universitaria. |
| `hospital-miguel-servet` | 4 | 7 | 7 | **7** | 7 | 7 | 9 | 19 | 550–750 m forma una meseta estable de 7 estaciones; 650 m no añade ruido y cubre el recinto. |
| `plaza-del-pilar` | 7 | **8** | 9 | 10 | 12 | 13 | 15 | 27 | 550 m refleja un centro urbano denso: 8 estaciones próximas sin incluir todo el Casco Histórico. |
| `parque-grande` | 2 | 5 | 8 | 9 | 9 | 11 | **11** | 20 | El punto es el centro de un parque de ~27 ha; las estaciones están en el perímetro, por lo que un radio amplio (800 m) es razonable para cubrir accesos. |

## 4. Notas de fuente y estado

- `sourceNote` en español e inglés incluye ahora: objeto OSM, tipo e ID, URL de
  OSM, fuente Nominatim, fecha `2026-12-30`, contraste con el GBFS oficial de
  Zaragoza y estado explícito **verificado documentalmente / pendiente de comprobación sobre el terreno (sin visita física)**.
- La nota reutilizable está exportada como
  `DESTINATION_OSM_VALIDATION_NOTE_ES` (`src/lib/destinations.ts`) y
  `DESTINATION_OSM_VALIDATION_NOTE_EN`
  (`src/lib/i18n/destinations-editorial.ts`), junto a
  `DESTINATION_VALIDATION_DATE`.
- El contrato está cubierto por `tests/destinations-validation.test.ts`.

## 5. Limitaciones y trabajo pendiente

- **Sin validación física**: no se ha comprobado sobre el terreno la ubicación
  real de accesos, entradas de facultades/hospital, barreras, obras ni la
  adecuación peatonal/ciclable de los recorridos.
- **Distancias en línea recta**: la distancia a estaciones es geográfica
  aproximada (haversine), no distancia real por calles ni tiempo de viaje.
- **Centroides de polígonos grandes**: en `campus-san-francisco`,
  `hospital-miguel-servet` y especialmente `parque-grande`, la coordenada es el
  centro del objeto OSM, no una entrada concreta. La comprobación de campo
  debería decidir si conviene mantener el centroide o mover el punto a un
  acceso principal y, solo entonces, replantear el radio.
- **Feed dinámico**: los recuentos de estaciones y distancias a la más cercana
  son válidos para la consulta del 2026-12-30 y pueden cambiar con el tiempo.
- Queda pendiente la comprobación sobre el terreno antes de dar por cerrada la
  validación de coordenadas, radios y accesos.
