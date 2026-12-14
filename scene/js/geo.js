// Where on Earth the island's sky is: the sun and moon rise and set as they do there.
// Default: the PC's time zone (no location permission, no network). Each zone maps to its main city;
// unknown zones fall back to a longitude from the UTC offset and a latitude for the region.
// Override in config.js (lat/lon), or with ?lat=..&lon=.. / ?tz=Asia/Tokyo in a preview.
window.CW = window.CW || {};
CW.geo = (function () {
  // IANA zone -> [lat, lon, place]. Main city of the zone; a few big single-zone countries use a central point.
  const Z = {
    // Europe and the Atlantic
    'Europe/London': [51.51, -0.13, 'London'], 'Europe/Dublin': [53.35, -6.26, 'Dublin'], 'Europe/Lisbon': [38.72, -9.14, 'Lisbon'],
    'Europe/Madrid': [40.42, -3.7, 'Madrid'], 'Europe/Paris': [48.86, 2.35, 'Paris'], 'Europe/Brussels': [50.85, 4.35, 'Brussels'],
    'Europe/Amsterdam': [52.37, 4.9, 'Amsterdam'], 'Europe/Luxembourg': [49.61, 6.13, 'Luxembourg'], 'Europe/Berlin': [52.52, 13.4, 'Berlin'],
    'Europe/Zurich': [47.38, 8.54, 'Zurich'], 'Europe/Vienna': [48.21, 16.37, 'Vienna'], 'Europe/Rome': [41.9, 12.5, 'Rome'],
    'Europe/Copenhagen': [55.68, 12.57, 'Copenhagen'], 'Europe/Oslo': [59.91, 10.75, 'Oslo'], 'Europe/Stockholm': [59.33, 18.07, 'Stockholm'],
    'Europe/Helsinki': [60.17, 24.94, 'Helsinki'], 'Europe/Tallinn': [59.44, 24.75, 'Tallinn'], 'Europe/Riga': [56.95, 24.11, 'Riga'],
    'Europe/Vilnius': [54.69, 25.28, 'Vilnius'], 'Europe/Warsaw': [52.23, 21.01, 'Warsaw'], 'Europe/Prague': [50.08, 14.44, 'Prague'],
    'Europe/Bratislava': [48.15, 17.11, 'Bratislava'], 'Europe/Budapest': [47.5, 19.04, 'Budapest'], 'Europe/Ljubljana': [46.06, 14.51, 'Ljubljana'],
    'Europe/Zagreb': [45.81, 15.98, 'Zagreb'], 'Europe/Belgrade': [44.79, 20.45, 'Belgrade'], 'Europe/Sarajevo': [43.86, 18.41, 'Sarajevo'],
    'Europe/Skopje': [42.0, 21.43, 'Skopje'], 'Europe/Podgorica': [42.44, 19.26, 'Podgorica'], 'Europe/Tirane': [41.33, 19.82, 'Tirana'],
    'Europe/Athens': [37.98, 23.73, 'Athens'], 'Europe/Sofia': [42.7, 23.32, 'Sofia'], 'Europe/Bucharest': [44.43, 26.1, 'Bucharest'],
    'Europe/Chisinau': [47.01, 28.86, 'Chisinau'], 'Europe/Kiev': [50.45, 30.52, 'Kyiv'], 'Europe/Kyiv': [50.45, 30.52, 'Kyiv'],
    'Europe/Minsk': [53.9, 27.57, 'Minsk'], 'Europe/Moscow': [55.76, 37.62, 'Moscow'], 'Europe/Istanbul': [41.01, 28.98, 'Istanbul'],
    'Europe/Malta': [35.9, 14.51, 'Valletta'], 'Europe/Monaco': [43.74, 7.42, 'Monaco'], 'Europe/Andorra': [42.51, 1.52, 'Andorra'],
    'Europe/Gibraltar': [36.14, -5.35, 'Gibraltar'], 'Europe/Vaduz': [47.14, 9.52, 'Vaduz'], 'Europe/San_Marino': [43.94, 12.45, 'San Marino'],
    'Europe/Vatican': [41.9, 12.45, 'Vatican'], 'Europe/Samara': [53.2, 50.15, 'Samara'], 'Europe/Kaliningrad': [54.71, 20.51, 'Kaliningrad'],
    'Europe/Volgograd': [48.71, 44.51, 'Volgograd'], 'Europe/Simferopol': [44.95, 34.1, 'Simferopol'], 'Europe/Nicosia': [35.19, 33.38, 'Nicosia'],
    'Europe/Isle_of_Man': [54.15, -4.48, 'Douglas'], 'Europe/Jersey': [49.19, -2.11, 'Jersey'], 'Europe/Guernsey': [49.45, -2.54, 'Guernsey'],
    'Atlantic/Reykjavik': [64.15, -21.94, 'Reykjavik'], 'Atlantic/Canary': [28.1, -15.41, 'Las Palmas'], 'Atlantic/Azores': [37.74, -25.67, 'the Azores'],
    'Atlantic/Madeira': [32.65, -16.91, 'Madeira'], 'Atlantic/Faroe': [62.01, -6.77, 'Torshavn'], 'Atlantic/Bermuda': [32.29, -64.78, 'Bermuda'],
    'Atlantic/Cape_Verde': [14.92, -23.51, 'Praia'],
    // North and Central America, the Caribbean
    'America/New_York': [40.71, -74.01, 'New York'], 'America/Detroit': [42.33, -83.05, 'Detroit'], 'America/Toronto': [43.65, -79.38, 'Toronto'],
    'America/Montreal': [45.5, -73.57, 'Montreal'], 'America/Chicago': [41.88, -87.63, 'Chicago'], 'America/Winnipeg': [49.9, -97.14, 'Winnipeg'],
    'America/Denver': [39.74, -104.99, 'Denver'], 'America/Phoenix': [33.45, -112.07, 'Phoenix'], 'America/Edmonton': [53.55, -113.49, 'Edmonton'],
    'America/Boise': [43.62, -116.2, 'Boise'], 'America/Los_Angeles': [34.05, -118.24, 'Los Angeles'], 'America/Vancouver': [49.28, -123.12, 'Vancouver'],
    'America/Anchorage': [61.22, -149.9, 'Anchorage'], 'America/Juneau': [58.3, -134.42, 'Juneau'], 'America/Adak': [51.88, -176.66, 'Adak'],
    'Pacific/Honolulu': [21.31, -157.86, 'Honolulu'], 'America/Halifax': [44.65, -63.57, 'Halifax'], 'America/St_Johns': [47.56, -52.71, "St. John's"],
    'America/Regina': [50.45, -104.61, 'Regina'], 'America/Indiana/Indianapolis': [39.77, -86.16, 'Indianapolis'], 'America/Indianapolis': [39.77, -86.16, 'Indianapolis'],
    'America/Kentucky/Louisville': [38.25, -85.76, 'Louisville'], 'America/Louisville': [38.25, -85.76, 'Louisville'], 'America/Puerto_Rico': [18.47, -66.11, 'San Juan'],
    'America/Mexico_City': [19.43, -99.13, 'Mexico City'], 'America/Monterrey': [25.69, -100.32, 'Monterrey'], 'America/Tijuana': [32.51, -117.04, 'Tijuana'],
    'America/Cancun': [21.16, -86.85, 'Cancun'], 'America/Guatemala': [14.63, -90.51, 'Guatemala City'], 'America/El_Salvador': [13.69, -89.22, 'San Salvador'],
    'America/Tegucigalpa': [14.07, -87.19, 'Tegucigalpa'], 'America/Managua': [12.11, -86.24, 'Managua'], 'America/Costa_Rica': [9.93, -84.08, 'San Jose'],
    'America/Panama': [8.98, -79.52, 'Panama City'], 'America/Havana': [23.11, -82.37, 'Havana'], 'America/Jamaica': [18.0, -76.79, 'Kingston'],
    'America/Santo_Domingo': [18.49, -69.93, 'Santo Domingo'], 'America/Port-au-Prince': [18.59, -72.31, 'Port-au-Prince'], 'America/Nassau': [25.05, -77.36, 'Nassau'],
    'America/Barbados': [13.1, -59.61, 'Bridgetown'], 'America/Martinique': [14.6, -61.08, 'Fort-de-France'], 'America/Curacao': [12.12, -68.88, 'Willemstad'],
    'America/Godthab': [64.18, -51.72, 'Nuuk'], 'America/Nuuk': [64.18, -51.72, 'Nuuk'],
    // South America
    'America/Bogota': [4.71, -74.07, 'Bogota'], 'America/Caracas': [10.49, -66.88, 'Caracas'], 'America/Lima': [-12.05, -77.04, 'Lima'],
    'America/Guayaquil': [-2.17, -79.92, 'Guayaquil'], 'America/La_Paz': [-16.5, -68.15, 'La Paz'], 'America/Santiago': [-33.45, -70.67, 'Santiago'],
    'America/Argentina/Buenos_Aires': [-34.6, -58.38, 'Buenos Aires'], 'America/Buenos_Aires': [-34.6, -58.38, 'Buenos Aires'],
    'America/Montevideo': [-34.9, -56.16, 'Montevideo'], 'America/Asuncion': [-25.26, -57.58, 'Asuncion'], 'America/Sao_Paulo': [-23.55, -46.63, 'Sao Paulo'],
    'America/Manaus': [-3.12, -60.02, 'Manaus'], 'America/Fortaleza': [-3.73, -38.53, 'Fortaleza'], 'America/Recife': [-8.05, -34.88, 'Recife'],
    'America/Bahia': [-12.97, -38.51, 'Salvador'], 'America/Belem': [-1.46, -48.49, 'Belem'], 'America/Cayenne': [4.92, -52.31, 'Cayenne'],
    'America/Paramaribo': [5.85, -55.2, 'Paramaribo'], 'America/Guyana': [6.8, -58.16, 'Georgetown'],
    // Asia
    'Asia/Tokyo': [35.68, 139.69, 'Tokyo'], 'Asia/Seoul': [37.57, 126.98, 'Seoul'], 'Asia/Pyongyang': [39.04, 125.76, 'Pyongyang'],
    'Asia/Shanghai': [31.23, 121.47, 'Shanghai'], 'Asia/Hong_Kong': [22.32, 114.17, 'Hong Kong'], 'Asia/Macau': [22.2, 113.54, 'Macau'],
    'Asia/Taipei': [25.03, 121.57, 'Taipei'], 'Asia/Manila': [14.6, 120.98, 'Manila'], 'Asia/Singapore': [1.35, 103.82, 'Singapore'],
    'Asia/Kuala_Lumpur': [3.14, 101.69, 'Kuala Lumpur'], 'Asia/Jakarta': [-6.21, 106.85, 'Jakarta'], 'Asia/Makassar': [-5.15, 119.43, 'Makassar'],
    'Asia/Jayapura': [-2.53, 140.72, 'Jayapura'], 'Asia/Bangkok': [13.76, 100.5, 'Bangkok'], 'Asia/Ho_Chi_Minh': [10.82, 106.63, 'Ho Chi Minh City'],
    'Asia/Saigon': [10.82, 106.63, 'Ho Chi Minh City'], 'Asia/Phnom_Penh': [11.56, 104.92, 'Phnom Penh'], 'Asia/Vientiane': [17.98, 102.63, 'Vientiane'],
    'Asia/Yangon': [16.87, 96.2, 'Yangon'], 'Asia/Rangoon': [16.87, 96.2, 'Yangon'], 'Asia/Dhaka': [23.81, 90.41, 'Dhaka'],
    'Asia/Kolkata': [21.0, 78.0, 'India'], 'Asia/Calcutta': [21.0, 78.0, 'India'], 'Asia/Kathmandu': [27.72, 85.32, 'Kathmandu'],
    'Asia/Katmandu': [27.72, 85.32, 'Kathmandu'], 'Asia/Thimphu': [27.47, 89.64, 'Thimphu'], 'Asia/Colombo': [6.93, 79.86, 'Colombo'],
    'Asia/Karachi': [24.86, 67.01, 'Karachi'], 'Asia/Kabul': [34.56, 69.21, 'Kabul'], 'Asia/Tashkent': [41.3, 69.24, 'Tashkent'],
    'Asia/Almaty': [43.24, 76.89, 'Almaty'], 'Asia/Bishkek': [42.87, 74.59, 'Bishkek'], 'Asia/Dushanbe': [38.56, 68.79, 'Dushanbe'],
    'Asia/Ashgabat': [37.95, 58.38, 'Ashgabat'], 'Asia/Tehran': [35.69, 51.39, 'Tehran'], 'Asia/Baku': [40.41, 49.87, 'Baku'],
    'Asia/Tbilisi': [41.72, 44.79, 'Tbilisi'], 'Asia/Yerevan': [40.18, 44.51, 'Yerevan'], 'Asia/Dubai': [25.2, 55.27, 'Dubai'],
    'Asia/Muscat': [23.59, 58.41, 'Muscat'], 'Asia/Qatar': [25.29, 51.53, 'Doha'], 'Asia/Bahrain': [26.23, 50.59, 'Manama'],
    'Asia/Kuwait': [29.38, 47.99, 'Kuwait City'], 'Asia/Riyadh': [24.71, 46.68, 'Riyadh'], 'Asia/Baghdad': [33.31, 44.36, 'Baghdad'],
    'Asia/Amman': [31.95, 35.93, 'Amman'], 'Asia/Damascus': [33.51, 36.29, 'Damascus'], 'Asia/Beirut': [33.89, 35.5, 'Beirut'],
    'Asia/Jerusalem': [31.77, 35.21, 'Jerusalem'], 'Asia/Tel_Aviv': [32.08, 34.78, 'Tel Aviv'], 'Asia/Gaza': [31.5, 34.47, 'Gaza'],
    'Asia/Hebron': [31.53, 35.1, 'Hebron'], 'Asia/Nicosia': [35.19, 33.38, 'Nicosia'], 'Asia/Aden': [12.79, 45.02, 'Aden'],
    'Asia/Ulaanbaatar': [47.89, 106.91, 'Ulaanbaatar'], 'Asia/Irkutsk': [52.29, 104.28, 'Irkutsk'], 'Asia/Novosibirsk': [55.01, 82.93, 'Novosibirsk'],
    'Asia/Omsk': [54.99, 73.37, 'Omsk'], 'Asia/Yekaterinburg': [56.84, 60.61, 'Yekaterinburg'], 'Asia/Krasnoyarsk': [56.01, 92.85, 'Krasnoyarsk'],
    'Asia/Vladivostok': [43.12, 131.89, 'Vladivostok'], 'Asia/Yakutsk': [62.03, 129.73, 'Yakutsk'], 'Asia/Magadan': [59.56, 150.8, 'Magadan'],
    'Asia/Kamchatka': [53.02, 158.65, 'Petropavlovsk'], 'Asia/Brunei': [4.94, 114.95, 'Bandar Seri Begawan'], 'Asia/Dili': [-8.56, 125.57, 'Dili'],
    // Africa and the Indian Ocean
    'Africa/Cairo': [30.04, 31.24, 'Cairo'], 'Africa/Johannesburg': [-26.2, 28.05, 'Johannesburg'], 'Africa/Lagos': [6.52, 3.38, 'Lagos'],
    'Africa/Nairobi': [-1.29, 36.82, 'Nairobi'], 'Africa/Casablanca': [33.57, -7.59, 'Casablanca'], 'Africa/Algiers': [36.75, 3.06, 'Algiers'],
    'Africa/Tunis': [36.81, 10.18, 'Tunis'], 'Africa/Tripoli': [32.89, 13.19, 'Tripoli'], 'Africa/Accra': [5.6, -0.19, 'Accra'],
    'Africa/Abidjan': [5.36, -4.01, 'Abidjan'], 'Africa/Dakar': [14.72, -17.47, 'Dakar'], 'Africa/Addis_Ababa': [9.03, 38.74, 'Addis Ababa'],
    'Africa/Khartoum': [15.5, 32.56, 'Khartoum'], 'Africa/Kampala': [0.35, 32.58, 'Kampala'], 'Africa/Dar_es_Salaam': [-6.79, 39.21, 'Dar es Salaam'],
    'Africa/Kinshasa': [-4.44, 15.27, 'Kinshasa'], 'Africa/Luanda': [-8.84, 13.23, 'Luanda'], 'Africa/Harare': [-17.83, 31.05, 'Harare'],
    'Africa/Lusaka': [-15.39, 28.32, 'Lusaka'], 'Africa/Maputo': [-25.97, 32.57, 'Maputo'], 'Africa/Windhoek': [-22.56, 17.08, 'Windhoek'],
    'Africa/Kigali': [-1.94, 30.06, 'Kigali'], 'Africa/Douala': [4.05, 9.7, 'Douala'], 'Indian/Mauritius': [-20.16, 57.5, 'Port Louis'],
    'Indian/Reunion': [-20.88, 55.45, 'Saint-Denis'], 'Indian/Maldives': [4.18, 73.51, 'Male'], 'Indian/Antananarivo': [-18.88, 47.51, 'Antananarivo'],
    // Oceania
    'Australia/Sydney': [-33.87, 151.21, 'Sydney'], 'Australia/Melbourne': [-37.81, 144.96, 'Melbourne'], 'Australia/Brisbane': [-27.47, 153.03, 'Brisbane'],
    'Australia/Perth': [-31.95, 115.86, 'Perth'], 'Australia/Adelaide': [-34.93, 138.6, 'Adelaide'], 'Australia/Darwin': [-12.46, 130.84, 'Darwin'],
    'Australia/Hobart': [-42.88, 147.33, 'Hobart'], 'Australia/Canberra': [-35.28, 149.13, 'Canberra'], 'Pacific/Auckland': [-36.85, 174.76, 'Auckland'],
    'Pacific/Fiji': [-18.14, 178.44, 'Suva'], 'Pacific/Guam': [13.44, 144.79, 'Guam'], 'Pacific/Port_Moresby': [-9.44, 147.18, 'Port Moresby'],
    'Pacific/Tahiti': [-17.53, -149.57, 'Tahiti'], 'Pacific/Noumea': [-22.28, 166.46, 'Noumea'], 'Pacific/Tongatapu': [-21.14, -175.2, "Nuku'alofa"],
    'Pacific/Apia': [-13.83, -171.76, 'Apia'],
  };
  // Latitude for a zone we don't know, by its region.
  const REGION_LAT = { Europe: 50, America: 35, Asia: 30, Africa: 5, Australia: -30, Pacific: -15, Atlantic: 35, Indian: -10, Antarctica: -75, Arctic: 78 };

  const valid = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

  // o: {lat, lon (manual, from config or the URL), tz (IANA name), stdOffsetMin (minutes east of UTC, standard time)}.
  // -> {lat, lon, place, source: 'manual' | 'timezone' | 'offset', tz}
  function resolve(o) {
    o = o || {};
    if (valid(o.lat, o.lon)) return { lat: o.lat, lon: o.lon, place: o.place || 'your spot', source: 'manual', tz: o.tz || null };
    const z = o.tz && Z[o.tz];
    if (z) return { lat: z[0], lon: z[1], place: z[2], source: 'timezone', tz: o.tz };
    const region = o.tz ? String(o.tz).split('/')[0] : '';
    const lon = Number.isFinite(o.stdOffsetMin) ? Math.max(-180, Math.min(180, o.stdOffsetMin / 4)) : 0;
    const lat = region in REGION_LAT ? REGION_LAT[region] : 45;
    return { lat, lon, place: o.tz ? String(o.tz).split('/').pop().replace(/_/g, ' ') : 'somewhere', source: 'offset', tz: o.tz || null };
  }

  // What the browser knows about this PC's time zone.
  function local() {
    let tz = null;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { tz = null; }
    const y = new Date().getFullYear();
    // Standard time = the smaller of the January and July offsets (east positive).
    const std = -Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
    return { tz, stdOffsetMin: std };
  }

  // Sunrise and sunset on the local calendar day of `date` (sun's upper edge at the horizon, with refraction).
  // -> {rise: Date|null, set: Date|null} (null in polar day or night).
  function sunTimes(date, lat, lon) {
    const sun = CW.map.sun, H = -0.833;
    const d0 = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const alt = (ms) => sun(new Date(ms), lat, lon).alt - H;
    let rise = null, set = null;
    const STEP = 10 * 60e3;
    let prevT = d0.getTime(), prev = alt(prevT);
    for (let t = prevT + STEP; t <= d0.getTime() + 24 * 3600e3; t += STEP) {
      const a = alt(t);
      if ((prev < 0) !== (a < 0)) {
        let lo = t - STEP, hi = t;
        for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if ((alt(m) < 0) === (prev < 0)) lo = m; else hi = m; }
        if (prev < 0 && !rise) rise = new Date(hi); else if (prev >= 0 && !set) set = new Date(hi);
      }
      prev = a;
    }
    return { rise, set };
  }

  return { ZONES: Z, resolve, local, sunTimes };
})();
