import { MapDefinition } from '../types/game';
import { COUNTRIES } from './countryGeo';
export { CITY_MAPS } from './cityMaps';

export const WORLD_MAPS: MapDefinition[] = [
  {
    id: 'diverse',
    name: 'A Diverse World',
    subtitle: 'Ausgewogene globale Mischung aus Metropolen, Küsten & Landschaften',
    type: 'world',
    flag: '🌍',
    badge: 'Beliebt',
    bounds: [-55, -165, 72, 175],
  },
  {
    id: 'world',
    name: 'World',
    subtitle: 'Alle Kontinente — zufällige Straßenpanoramen weltweit',
    type: 'world',
    flag: '🗺️',
    badge: 'Klassiker',
    bounds: [-55, -165, 72, 175],
  },
  {
    id: 'famous',
    name: 'Famous Places',
    subtitle: 'Weltberühmte Wahrzeichen, Plätze & Skylines',
    type: 'world',
    flag: '🏛️',
    badge: 'Einsteiger',
    bounds: [-55, -165, 72, 175],
  },
  {
    id: 'rural',
    name: 'Rural World',
    subtitle: 'Abgelegene Täler, Berge, Fjorde & Landstraßen',
    type: 'world',
    flag: '🏔️',
    badge: 'Experte',
    bounds: [-55, -165, 72, 175],
  },
  {
    id: 'capitals',
    name: 'Hauptstädte',
    subtitle: 'Spawne weltweit nur in Hauptstädten & errate das richtige Land',
    type: 'world',
    flag: '👑',
    badge: 'Neu',
    bounds: [-55, -165, 72, 175],
  },
];

export const COUNTRY_MAPS: MapDefinition[] = COUNTRIES.map((c) => ({
  id: `country-${c.code.toLowerCase()}`,
  name: c.nameDe,
  subtitle: `${c.name} • ${c.region}`,
  type: 'country',
  countryCode: c.code,
  flag: c.flag,
  bounds: c.bounds,
}));

export const POPULAR_CITY_PRESETS: Array<{ query: string; label: string; flag: string }> = [
  { query: 'Bremen, Germany', label: 'Bremen', flag: '🇩🇪' },
  { query: 'Berlin, Germany', label: 'Berlin', flag: '🇩🇪' },
  { query: 'Tokyo, Japan', label: 'Tokio', flag: '🇯🇵' },
  { query: 'New York City, USA', label: 'New York', flag: '🇺🇸' },
  { query: 'Paris, France', label: 'Paris', flag: '🇫🇷' },
  { query: 'London, United Kingdom', label: 'London', flag: '🇬🇧' },
  { query: 'Rome, Italy', label: 'Rom', flag: '🇮🇹' },
  { query: 'Amsterdam, Netherlands', label: 'Amsterdam', flag: '🇳🇱' },
];
