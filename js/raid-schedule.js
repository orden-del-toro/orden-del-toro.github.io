(function (root) {
  'use strict';

  const SERVER_TIME_ZONE = 'Europe/Paris';
  const SCHEDULE_DAYS = { lunes: 0, martes: 1, miercoles: 2, jueves: 3, viernes: 4, sabado: 5, domingo: 6 };
  const TIME_PATTERN = /(\d{1,2}):(\d{2})(?:\s*(?:ST|server\s*time))?/i;
  const COUNTRY_CODES = {
    AR: 'ARG', CO: 'COL', CL: 'CHL', UY: 'URY', PY: 'PRY', BO: 'BOL', PE: 'PER', EC: 'ECU', VE: 'VEN', BR: 'BRA', MX: 'MEX',
    US: 'USA', CA: 'CAN', PA: 'PAN', CR: 'CRI', GT: 'GTM', HN: 'HND', SV: 'SLV', NI: 'NIC', CU: 'CUB', DO: 'DOM', PR: 'PRI',
    FR: 'FRA', ES: 'ESP', GB: 'GBR', PT: 'PRT', DE: 'DEU', IT: 'ITA', NL: 'NLD', BE: 'BEL', CH: 'CHE', AT: 'AUT', IE: 'IRL',
    PL: 'POL', SE: 'SWE', NO: 'NOR', DK: 'DNK', FI: 'FIN', RU: 'RUS', UA: 'UKR', GR: 'GRC', TR: 'TUR', AU: 'AUS', NZ: 'NZL',
    JP: 'JPN', CN: 'CHN', KR: 'KOR', IN: 'IND', ID: 'IDN', PH: 'PHL', TH: 'THA', SG: 'SGP', MY: 'MYS', ZA: 'ZAF', EG: 'EGY',
    IL: 'ISR', AE: 'ARE', SA: 'SAU', PK: 'PAK', BD: 'BGD', LK: 'LKA', NG: 'NGA', KE: 'KEN', MA: 'MAR', IS: 'ISL'
  };
  const TIME_ZONE_COUNTRIES = [
    [/^America\/(?:Argentina\/.*|Buenos_Aires|Catamarca|Cordoba|Jujuy|Mendoza|Salta|San_Juan|San_Luis|Tucuman|Ushuaia|Rio_Gallegos)$/, 'ARG'],
    [/^America\/Bogota$/, 'COL'], [/^America\/Santiago$/, 'CHL'], [/^America\/Montevideo$/, 'URY'],
    [/^America\/Asuncion$/, 'PRY'], [/^America\/La_Paz$/, 'BOL'], [/^America\/Lima$/, 'PER'], [/^America\/(?:Guayaquil|Galapagos)$/, 'ECU'],
    [/^America\/Caracas$/, 'VEN'], [/^America\/(?:Sao_Paulo|Manaus|Belem|Fortaleza|Recife|Bahia|Porto_Velho|Boa_Vista|Araguaina|Cuiaba|Campo_Grande|Maceio|Santarem)$/, 'BRA'],
    [/^America\/(?:Mexico_City|Cancun|Monterrey|Merida|Tijuana|Mazatlan|Chihuahua|Hermosillo|Matamoros|Ojinaga)$/, 'MEX'],
    [/^America\/(?:Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Yellowknife|Whitehorse|Iqaluit|Moncton|Goose_Bay)$/, 'CAN'],
    [/^America\/(?:New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Honolulu|Detroit|Boise|Indianapolis|Miami|Seattle|Juneau|Sitka|Nome|Adak)$/, 'USA'],
    [/^Europe\/Paris$/, 'FRA'], [/^Europe\/Madrid$/, 'ESP'], [/^Europe\/London$/, 'GBR'], [/^Europe\/Lisbon$/, 'PRT'],
    [/^Europe\/Berlin$/, 'DEU'], [/^Europe\/Rome$/, 'ITA'], [/^Europe\/Amsterdam$/, 'NLD'], [/^Europe\/Brussels$/, 'BEL'],
    [/^Europe\/Zurich$/, 'CHE'], [/^Europe\/Vienna$/, 'AUT'], [/^Europe\/Dublin$/, 'IRL'], [/^Europe\/Warsaw$/, 'POL'],
    [/^Europe\/Stockholm$/, 'SWE'], [/^Europe\/Oslo$/, 'NOR'], [/^Europe\/Copenhagen$/, 'DNK'], [/^Europe\/Helsinki$/, 'FIN'],
    [/^Europe\/Moscow$/, 'RUS'], [/^Europe\/Kyiv$/, 'UKR'], [/^Europe\/Athens$/, 'GRC'], [/^Europe\/Istanbul$/, 'TUR'],
    [/^Australia\//, 'AUS'], [/^Pacific\/Auckland$/, 'NZL'], [/^Asia\/Tokyo$/, 'JPN'], [/^Asia\/Shanghai$/, 'CHN'],
    [/^Asia\/Seoul$/, 'KOR'], [/^Asia\/Kolkata$/, 'IND'], [/^Asia\/Jakarta$/, 'IDN'], [/^Asia\/Manila$/, 'PHL'],
    [/^Asia\/Bangkok$/, 'THA'], [/^Asia\/Singapore$/, 'SGP'], [/^Asia\/Kuala_Lumpur$/, 'MYS'], [/^Africa\/Johannesburg$/, 'ZAF'],
    [/^Africa\/Cairo$/, 'EGY'], [/^Asia\/Jerusalem$/, 'ISR'], [/^Asia\/Dubai$/, 'ARE'], [/^Asia\/Riyadh$/, 'SAU'],
    [/^Asia\/Karachi$/, 'PAK'], [/^Asia\/Dhaka$/, 'BGD'], [/^Asia\/Colombo$/, 'LKA'], [/^Africa\/Lagos$/, 'NGA'],
    [/^Africa\/Nairobi$/, 'KEN'], [/^Africa\/Casablanca$/, 'MAR'], [/^Atlantic\/Reykjavik$/, 'ISL']
  ];

  function zonedParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(date);
    return Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
  }

  function offsetAt(date, timeZone) {
    const parts = zonedParts(date, timeZone);
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - date.getTime();
  }

  function dateInZone(year, month, day, hour, minute, timeZone) {
    const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute);
    let timestamp = wallClockAsUtc;
    for (let pass = 0; pass < 3; pass++) timestamp = wallClockAsUtc - offsetAt(new Date(timestamp), timeZone);
    return new Date(timestamp);
  }

  function normalizedDay(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  }

  function splitEntry(item) {
    const type = String(item?.type || '').trim();
    const time = String(item?.time || '').trim();
    if (type) return { type, time };
    const legacy = time.match(/^(.*?)\s*(?:[·•]\s*|\s+)(\d{1,2}:\d{2}(?:\s*(?:ST|server\s*time))?)$/i);
    return legacy ? { type: legacy[1].trim(), time: legacy[2].trim() } : { type: '', time };
  }

  function countryCode() {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const mappedZone = TIME_ZONE_COUNTRIES.find(([pattern]) => pattern.test(timeZone));
    if (mappedZone) return mappedZone[1];
    const locales = [...(navigator.languages || []), navigator.language || ''];
    for (const locale of locales) {
      try {
        const region = new Intl.Locale(locale).region;
        if (COUNTRY_CODES[region]) return COUNTRY_CODES[region];
      } catch {}
    }
    return 'LOC';
  }

  function getNext(schedule, now = new Date()) {
    const list = Array.isArray(schedule) ? schedule : [];
    const todayIndex = (now.getDay() + 6) % 7;
    const candidates = [];

    list.forEach((item, index) => {
      const targetIndex = SCHEDULE_DAYS[normalizedDay(item?.day)];
      if (targetIndex === undefined) return;
      const dayOffset = (targetIndex - todayIndex + 7) % 7;
      const fields = splitEntry(item);
      const timeMatch = fields.time.match(TIME_PATTERN);
      let eventAt;
      if (timeMatch) {
        const hour = Number(timeMatch[1]), minute = Number(timeMatch[2]);
        if (hour > 23 || minute > 59) return;
        let localScheduleDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
        function localEventTime(date) {
          const serverInstant = dateInZone(date.getFullYear(), date.getMonth() + 1, date.getDate(), hour, minute, SERVER_TIME_ZONE);
          return new Date(date.getFullYear(), date.getMonth(), date.getDate(), serverInstant.getHours(), serverInstant.getMinutes());
        }
        eventAt = localEventTime(localScheduleDate);
        if (eventAt <= now) {
          localScheduleDate = new Date(localScheduleDate.getFullYear(), localScheduleDate.getMonth(), localScheduleDate.getDate() + 7);
          eventAt = localEventTime(localScheduleDate);
        }
      } else {
        const localDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
        eventAt = dayOffset === 0 ? new Date(now.getTime() + 1) : new Date(localDate.getFullYear(), localDate.getMonth(), localDate.getDate());
      }
      candidates.push({ item, index, eventAt });
    });

    candidates.sort((a, b) => a.eventAt - b.eventAt || a.index - b.index);
    const next = candidates[0];
    if (!next) return null;

    const localDate = [next.eventAt.getFullYear(), next.eventAt.getMonth(), next.eventAt.getDate()].join('-');
    const currentLocalDate = [now.getFullYear(), now.getMonth(), now.getDate()].join('-');
    const localTime = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(next.eventAt);
    const timeZone = countryCode();
    const fields = splitEntry(next.item);
    const convertedTime = fields.time.replace(TIME_PATTERN, `${localTime} ${timeZone}`) || 'Horario por confirmar';
    const timeLabel = [fields.type, convertedTime].filter(Boolean).join(' · ');
    return { ...next, type: fields.type, time: fields.time, localDay: String(next.item.day || ''), localTime, timeLabel, isLocalToday: localDate === currentLocalDate };
  }

  root.ODTRaidSchedule = { getNext, splitEntry, serverTimeZone: SERVER_TIME_ZONE };
})(window);
