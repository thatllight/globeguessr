/**
 * GlobeGuessr — Location & Free Street-Level Panorama Service
 *
 * Hierarchy (100% free, NO Google Maps API):
 *  1. Mapillary Graph API v4 (when MAPILLARY_TOKEN is set in .env)
 *  2. Panoramax Federated Open-Source API (free, zero API key required)
 *  3. Curated Wikimedia Commons High-Res & 360° Fallback Dataset
 *
 * Plus Nominatim (OpenStreetMap) for arbitrary city search & reverse geocoding.
 */

const NOMINATIM_HEADERS = {
  'User-Agent': 'GlobeGuessr/1.0 (https://github.com/thatllight/globeguessr)',
  Accept: 'application/json',
};

/**
 * Curated global fallback dataset (verified coordinates + Wikimedia Commons images)
 * Ensures multiplayer and singleplayer never hit a black screen even offline/rate-limited.
 */
export const SERVER_CURATED_LOCATIONS = [
  {
    id: 'de-bremen-1',
    lat: 53.0758,
    lng: 8.8072,
    country: 'Germany',
    countryCode: 'DE',
    state: 'Bremen',
    city: 'Bremen',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 45,
    isPano: false,
    title: 'Bremen Marktplatz & Rathaus',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Bremen_Rathaus_und_Roland.jpg/1600px-Bremen_Rathaus_und_Roland.jpg',
    source: 'wikimedia',
  },
  {
    id: 'de-berlin-1',
    lat: 52.5163,
    lng: 13.3777,
    country: 'Germany',
    countryCode: 'DE',
    state: 'Berlin',
    city: 'Berlin',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 270,
    isPano: false,
    title: 'Brandenburger Tor, Berlin',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Brandenburger_Tor_abends.jpg/1600px-Brandenburger_Tor_abends.jpg',
    source: 'wikimedia',
  },
  {
    id: 'de-munich-1',
    lat: 48.1374,
    lng: 11.5755,
    country: 'Germany',
    countryCode: 'DE',
    state: 'Bayern',
    city: 'München',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 350,
    isPano: false,
    title: 'Marienplatz, München',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Stadtbild_M%C3%BCnchen.jpg/1600px-Stadtbild_M%C3%BCnchen.jpg',
    source: 'wikimedia',
  },
  {
    id: 'de-hamburg-1',
    lat: 53.5438,
    lng: 9.9999,
    country: 'Germany',
    countryCode: 'DE',
    state: 'Hamburg',
    city: 'Hamburg',
    category: ['world', 'diverse'],
    compassAngle: 120,
    isPano: false,
    title: 'Speicherstadt, Hamburg',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Speicherstadt_Hamburg_2019.jpg/1600px-Speicherstadt_Hamburg_2019.jpg',
    source: 'wikimedia',
  },
  {
    id: 'jp-tokyo-1',
    lat: 35.6595,
    lng: 139.7004,
    country: 'Japan',
    countryCode: 'JP',
    state: 'Tokyo',
    city: 'Tokyo',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 20,
    isPano: false,
    title: 'Shibuya Crossing, Tokyo',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Tokyo_Shibuya_Scramble_Crossing_2018-10-09.jpg/1600px-Tokyo_Shibuya_Scramble_Crossing_2018-10-09.jpg',
    source: 'wikimedia',
  },
  {
    id: 'jp-kyoto-1',
    lat: 34.9671,
    lng: 135.7727,
    country: 'Japan',
    countryCode: 'JP',
    state: 'Kyoto',
    city: 'Kyoto',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 85,
    isPano: false,
    title: 'Fushimi Inari, Kyoto',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg/1600px-Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg',
    source: 'wikimedia',
  },
  {
    id: 'fr-paris-1',
    lat: 48.8584,
    lng: 2.2945,
    country: 'France',
    countryCode: 'FR',
    state: 'Île-de-France',
    city: 'Paris',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 140,
    isPano: false,
    title: 'Champ de Mars, Paris',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg/1600px-Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg',
    source: 'wikimedia',
  },
  {
    id: 'us-nyc-1',
    lat: 40.758,
    lng: -73.9855,
    country: 'United States',
    countryCode: 'US',
    state: 'New York',
    city: 'New York',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 15,
    isPano: false,
    title: 'Times Square, New York',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/New_york_times_square-terabass.jpg/1600px-New_york_times_square-terabass.jpg',
    source: 'wikimedia',
  },
  {
    id: 'us-sf-1',
    lat: 37.8199,
    lng: -122.4783,
    country: 'United States',
    countryCode: 'US',
    state: 'California',
    city: 'San Francisco',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 350,
    isPano: false,
    title: 'Golden Gate Bridge, San Francisco',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/GoldenGateBridge-001.jpg/1600px-GoldenGateBridge-001.jpg',
    source: 'wikimedia',
  },
  {
    id: 'gb-london-1',
    lat: 51.5007,
    lng: -0.1246,
    country: 'United Kingdom',
    countryCode: 'GB',
    state: 'England',
    city: 'London',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 260,
    isPano: false,
    title: 'Westminster Bridge, London',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/Clock_Tower_-_Palace_of_Westminster%2C_London_-_May_2007.jpg/1600px-Clock_Tower_-_Palace_of_Westminster%2C_London_-_May_2007.jpg',
    source: 'wikimedia',
  },
  {
    id: 'it-rome-1',
    lat: 41.8902,
    lng: 12.4922,
    country: 'Italy',
    countryCode: 'IT',
    state: 'Lazio',
    city: 'Rome',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 75,
    isPano: false,
    title: 'Colosseo, Roma',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/1600px-Colosseo_2020.jpg',
    source: 'wikimedia',
  },
  {
    id: 'es-barcelona-1',
    lat: 41.4036,
    lng: 2.1744,
    country: 'Spain',
    countryCode: 'ES',
    state: 'Catalonia',
    city: 'Barcelona',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 310,
    isPano: false,
    title: 'Sagrada Família, Barcelona',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/%CE%A3%CE%B1%CE%B3%CF%81%CE%AC%CE%B4%CE%B1_%CE%A6%CE%B1%CE%BC%CE%AF%CE%BB%CE%B9%CE%B1_2941.jpg/1600px-%CE%A3%CE%B1%CE%B3%CF%81%CE%AC%CE%B4%CE%B1_%CE%A6%CE%B1%CE%BC%CE%AF%CE%BB%CE%B9%CE%B1_2941.jpg',
    source: 'wikimedia',
  },
  {
    id: 'br-rio-1',
    lat: -22.9519,
    lng: -43.2105,
    country: 'Brazil',
    countryCode: 'BR',
    state: 'Rio de Janeiro',
    city: 'Rio de Janeiro',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 110,
    isPano: false,
    title: 'Corcovado & Guanabara, Rio de Janeiro',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Cidade_Maravilhosa.jpg/1600px-Cidade_Maravilhosa.jpg',
    source: 'wikimedia',
  },
  {
    id: 'au-sydney-1',
    lat: -33.8568,
    lng: 151.2153,
    country: 'Australia',
    countryCode: 'AU',
    state: 'New South Wales',
    city: 'Sydney',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 50,
    isPano: false,
    title: 'Circular Quay, Sydney',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Sydney_Opera_House_Sails.jpg/1600px-Sydney_Opera_House_Sails.jpg',
    source: 'wikimedia',
  },
  {
    id: 'is-reykjavik-1',
    lat: 64.1417,
    lng: -21.9266,
    country: 'Iceland',
    countryCode: 'IS',
    state: 'Capital Region',
    city: 'Reykjavík',
    category: ['world', 'diverse', 'rural'],
    compassAngle: 135,
    isPano: false,
    title: 'Hallgrímskirkja, Reykjavík',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Hallgr%C3%ADmskirkja_2016.jpg/1600px-Hallgr%C3%ADmskirkja_2016.jpg',
    source: 'wikimedia',
  },
  {
    id: 'no-lofoten-1',
    lat: 67.9325,
    lng: 13.0886,
    country: 'Norway',
    countryCode: 'NO',
    state: 'Nordland',
    city: 'Reine',
    category: ['world', 'diverse', 'rural'],
    compassAngle: 290,
    isPano: false,
    title: 'Reine, Lofoten',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/Reine_Lofoten_2009.JPG/1600px-Reine_Lofoten_2009.JPG',
    source: 'wikimedia',
  },
  {
    id: 'ch-lauterbrunnen-1',
    lat: 46.5935,
    lng: 7.9091,
    country: 'Switzerland',
    countryCode: 'CH',
    state: 'Bern',
    city: 'Lauterbrunnen',
    category: ['world', 'diverse', 'rural'],
    compassAngle: 180,
    isPano: false,
    title: 'Lauterbrunnen Valley',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Lauterbrunnen_Valley_Switzerland.jpg/1600px-Lauterbrunnen_Valley_Switzerland.jpg',
    source: 'wikimedia',
  },
  {
    id: 'nl-amsterdam-1',
    lat: 52.3676,
    lng: 4.9041,
    country: 'Netherlands',
    countryCode: 'NL',
    state: 'North Holland',
    city: 'Amsterdam',
    category: ['world', 'diverse'],
    compassAngle: 200,
    isPano: false,
    title: 'Grachtengordel, Amsterdam',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/KeizersgrachtReguliersgrachtAmsterdam.jpg/1600px-KeizersgrachtReguliersgrachtAmsterdam.jpg',
    source: 'wikimedia',
  },
  {
    id: 'kr-seoul-1',
    lat: 37.5796,
    lng: 126.977,
    country: 'South Korea',
    countryCode: 'KR',
    state: 'Seoul',
    city: 'Seoul',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 0,
    isPano: false,
    title: 'Gyeongbokgung, Seoul',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Gyeongbokgung_Geunjeongjeon.jpg/1600px-Gyeongbokgung_Geunjeongjeon.jpg',
    source: 'wikimedia',
  },
  {
    id: 'za-capetown-1',
    lat: -33.9249,
    lng: 18.4241,
    country: 'South Africa',
    countryCode: 'ZA',
    state: 'Western Cape',
    city: 'Cape Town',
    category: ['world', 'diverse'],
    compassAngle: 165,
    isPano: false,
    title: 'Table Mountain & Cape Town',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Table_Mountain_DanieVDM.jpg/1600px-Table_Mountain_DanieVDM.jpg',
    source: 'wikimedia',
  },
  {
    id: 'eg-giza-1',
    lat: 29.9792,
    lng: 31.1342,
    country: 'Egypt',
    countryCode: 'EG',
    state: 'Giza',
    city: 'Giza',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 240,
    isPano: false,
    title: 'Giza Plateau, Egypt',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Kheops-Pyramid.jpg/1600px-Kheops-Pyramid.jpg',
    source: 'wikimedia',
  },
  {
    id: 'ca-banff-1',
    lat: 51.4254,
    lng: -116.1773,
    country: 'Canada',
    countryCode: 'CA',
    state: 'Alberta',
    city: 'Banff',
    category: ['world', 'diverse', 'rural'],
    compassAngle: 225,
    isPano: false,
    title: 'Moraine Lake, Banff',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Moraine_Lake_17092005.jpg/1600px-Moraine_Lake_17092005.jpg',
    source: 'wikimedia',
  },
  {
    id: 'nz-queenstown-1',
    lat: -45.0312,
    lng: 168.6626,
    country: 'New Zealand',
    countryCode: 'NZ',
    state: 'Otago',
    city: 'Queenstown',
    category: ['world', 'diverse', 'rural'],
    compassAngle: 120,
    isPano: false,
    title: 'Lake Wakatipu, Queenstown',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/Queenstown_1_%288168013172%29.jpg/1600px-Queenstown_1_%288168013172%29.jpg',
    source: 'wikimedia',
  },
  {
    id: 'gr-santorini-1',
    lat: 36.4618,
    lng: 25.3753,
    country: 'Greece',
    countryCode: 'GR',
    state: 'South Aegean',
    city: 'Oia',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 255,
    isPano: false,
    title: 'Oia, Santorini',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Oia%2C_Santorini_HDR_sunset.jpg/1600px-Oia%2C_Santorini_HDR_sunset.jpg',
    source: 'wikimedia',
  },
  {
    id: 'tr-istanbul-1',
    lat: 41.0086,
    lng: 28.9802,
    country: 'Turkey',
    countryCode: 'TR',
    state: 'Istanbul',
    city: 'Istanbul',
    category: ['world', 'diverse', 'famous'],
    compassAngle: 95,
    isPano: false,
    title: 'Sultanahmet, Istanbul',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Hagia_Sophia_Mars_2013.jpg/1600px-Hagia_Sophia_Mars_2013.jpg',
    source: 'wikimedia',
  },
  {
    id: 'ar-buenosaires-1',
    lat: -34.6037,
    lng: -58.3816,
    country: 'Argentina',
    countryCode: 'AR',
    state: 'Buenos Aires',
    city: 'Buenos Aires',
    category: ['world', 'diverse'],
    compassAngle: 180,
    isPano: false,
    title: 'Avenida 9 de Julio, Buenos Aires',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/ObeliscoBA2015.2.jpg/1600px-ObeliscoBA2015.2.jpg',
    source: 'wikimedia',
  },
];

/**
 * Query Panoramax Federated API (100% free, no API key required) for street-level imagery inside a bbox.
 * bbox format: [west, south, east, north]
 */
export async function searchPanoramaxByBbox(west, south, east, north, limit = 12) {
  const url = `https://api.panoramax.xyz/api/search?bbox=${west},${south},${east},${north}&limit=${limit}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/geo+json, application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    return features
      .map((f) => {
        const coords = f?.geometry?.coordinates;
        const hd = f?.assets?.hd?.href || f?.assets?.sd?.href || f?.assets?.thumb?.href;
        if (!coords || coords.length < 2 || !hd) return null;
        const fov = f?.properties?.['pers:interior_orientation']?.field_of_view;
        const isPano = fov === 360 || f?.properties?.['geovisio:image_type'] === 'equirectangular';
        const heading =
          f?.properties?.['view:azimuth'] ??
          f?.properties?.['exif']?.['Exif.GPSInfo.GPSImgDirection'] ??
          0;
        return {
          id: `panoramax-${f.id}`,
          lat: coords[1],
          lng: coords[0],
          imageUrl: hd,
          compassAngle: Number(heading) || 0,
          isPano: Boolean(isPano),
          source: 'panoramax',
          sequenceId: f?.collection || null,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Query Mapillary Graph API v4 when MAPILLARY_TOKEN is configured.
 * bbox format: [west, south, east, north]
 */
export async function searchMapillaryByBbox(west, south, east, north, token, limit = 12) {
  if (!token) return [];
  const fields = 'id,thumb_2048_url,thumb_1024_url,computed_geometry,compass_angle,is_pano,sequence';
  const url = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(
    token
  )}&fields=${fields}&bbox=${west},${south},${east},${north}&limit=${limit}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const data = await res.json();
    const items = Array.isArray(data?.data) ? data.data : [];
    return items
      .map((item) => {
        const coords = item?.computed_geometry?.coordinates;
        const img = item?.thumb_2048_url || item?.thumb_1024_url;
        if (!coords || coords.length < 2 || !img) return null;
        return {
          id: `mapillary-${item.id}`,
          lat: coords[1],
          lng: coords[0],
          imageUrl: img,
          compassAngle: Number(item.compass_angle) || 0,
          isPano: Boolean(item.is_pano),
          source: 'mapillary',
          sequenceId: item.sequence || null,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Nominatim City / Place search with GeoJSON polygon boundaries.
 */
export async function searchCityNominatim(query) {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    query
  )}&format=json&polygon_geojson=1&addressdetails=1&limit=6`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, { headers: NOMINATIM_HEADERS, signal: controller.signal });
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items.map((item) => {
      const bb = item.boundingbox || [];
      return {
        placeId: item.place_id,
        name: item.name || item.display_name?.split(',')[0] || query,
        displayName: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        // [south, west, north, east]
        bounds:
          bb.length === 4
            ? [parseFloat(bb[0]), parseFloat(bb[2]), parseFloat(bb[1]), parseFloat(bb[3])]
            : null,
        country: item.address?.country || '',
        countryCode: (item.address?.country_code || '').toUpperCase(),
        state: item.address?.state || item.address?.region || '',
        geojson: item.geojson || null,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Nominatim Reverse Geocoding for Country / State / City Streak verification.
 */
export async function reverseGeocodeNominatim(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1&zoom=10`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { headers: NOMINATIM_HEADERS, signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    return {
      country: addr.country || '',
      countryCode: (addr.country_code || '').toUpperCase(),
      state: addr.state || addr.region || addr.county || '',
      city: addr.city || addr.town || addr.village || addr.municipality || '',
      displayName: data?.display_name || '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Pick a validated round location for Multiplayer rooms.
 */
export async function pickMultiplayerLocation(mapConfig, usedIds = new Set(), mapillaryToken = '') {
  // 1. Custom map pins
  if (mapConfig?.customLocations?.length) {
    const unused = mapConfig.customLocations.filter((l) => !usedIds.has(l.id));
    const pool = unused.length ? unused : mapConfig.customLocations;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return {
      id: pick.id || `custom-${Date.now()}`,
      lat: pick.lat,
      lng: pick.lng,
      imageUrl: pick.imageUrl || SERVER_CURATED_LOCATIONS[0].imageUrl,
      compassAngle: pick.compassAngle ?? 0,
      isPano: Boolean(pick.isPano),
      country: pick.country || 'Custom',
      countryCode: pick.countryCode || 'XX',
      state: pick.state || '',
      city: pick.city || pick.title || '',
      title: pick.title || 'Custom Location',
      source: pick.imageUrl ? 'custom' : 'wikimedia',
    };
  }

  // 2. If specific city bounds are supplied, try Mapillary -> Panoramax inside bbox
  if (mapConfig?.bounds && mapConfig.type === 'city') {
    const [south, west, north, east] = mapConfig.bounds;
    const latSpan = Math.min(0.08, Math.max(0.015, (north - south) * 0.4));
    const lngSpan = Math.min(0.08, Math.max(0.015, (east - west) * 0.4));
    const centerLat = south + Math.random() * (north - south);
    const centerLng = west + Math.random() * (east - west);
    const qWest = Math.max(west, centerLng - lngSpan / 2);
    const qEast = Math.min(east, centerLng + lngSpan / 2);
    const qSouth = Math.max(south, centerLat - latSpan / 2);
    const qNorth = Math.min(north, centerLat + latSpan / 2);

    let candidates = [];
    if (mapillaryToken) {
      candidates = await searchMapillaryByBbox(qWest, qSouth, qEast, qNorth, mapillaryToken, 10);
    }
    if (!candidates.length) {
      candidates = await searchPanoramaxByBbox(qWest, qSouth, qEast, qNorth, 10);
    }
    if (!candidates.length) {
      // Try full city bbox on Panoramax
      candidates = await searchPanoramaxByBbox(west, south, east, north, 12);
    }
    const fresh = candidates.filter((c) => !usedIds.has(c.id));
    if (fresh.length) {
      const picked = fresh[Math.floor(Math.random() * fresh.length)];
      return {
        ...picked,
        country: mapConfig.country || '',
        countryCode: mapConfig.countryCode || '',
        city: mapConfig.name || '',
        state: mapConfig.state || '',
        title: mapConfig.name || 'City Street View',
      };
    }
  }

  // 3. Curated dataset filtered by country or category
  let pool = SERVER_CURATED_LOCATIONS;
  if (mapConfig?.countryCode) {
    const byCountry = pool.filter(
      (l) => l.countryCode.toUpperCase() === mapConfig.countryCode.toUpperCase()
    );
    if (byCountry.length) pool = byCountry;
  } else if (mapConfig?.id === 'famous') {
    pool = pool.filter((l) => l.category.includes('famous'));
  } else if (mapConfig?.id === 'rural') {
    pool = pool.filter((l) => l.category.includes('rural'));
  } else if (mapConfig?.id === 'capitals') {
    const capitalCities = new Set([
      'Berlin',
      'Tokyo',
      'Paris',
      'London',
      'Rome',
      'Reykjavík',
      'Amsterdam',
      'Seoul',
      'Cape Town',
      'Buenos Aires',
    ]);
    const capitals = pool.filter((l) => capitalCities.has(l.city));
    if (capitals.length) pool = capitals;
  }

  const unused = pool.filter((l) => !usedIds.has(l.id));
  const finalPool = unused.length ? unused : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}
