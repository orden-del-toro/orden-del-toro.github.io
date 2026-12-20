(function (root) {
  'use strict';

  const SERVER_TIME_ZONE = 'Europe/Paris';
  const SCHEDULE_DAYS = { lunes: 0, martes: 1, miercoles: 2, jueves: 3, viernes: 4, sabado: 5, domingo: 6 };
  const TIME_PATTERN = /(\d{1,2}):(\d{2})(?:\s*(?:ST|server\s*time))?/i;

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

  function timeZoneAbbreviation(date) {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const abbreviation = locale => new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: '2-digit',
      timeZoneName: 'short'
    }).formatToParts(date).find(part => part.type === 'timeZoneName')?.value || '';
    const local = abbreviation(navigator.language || 'es-AR');
    if (local && !/^(?:GMT|UTC)[+-]/i.test(local)) return local;
    if (/^America\/Argentina\//.test(timeZone)) return 'ART';
    if (timeZone === 'Europe/Paris') {
      const european = abbreviation('en-GB');
      if (european && !/^(?:GMT|UTC)[+-]/i.test(european)) return european;
    }
    const english = abbreviation('en-US');
    if (english && !/^(?:GMT|UTC)[+-]/i.test(english)) return english;
    return local.replace(/^GMT/i, 'UTC') || 'UTC';
  }

  function getNext(schedule, now = new Date()) {
    const list = Array.isArray(schedule) ? schedule : [];
    const todayIndex = (now.getDay() + 6) % 7;
    const candidates = [];

    list.forEach((item, index) => {
      const targetIndex = SCHEDULE_DAYS[normalizedDay(item?.day)];
      if (targetIndex === undefined) return;
      const dayOffset = (targetIndex - todayIndex + 7) % 7;
      const timeMatch = String(item?.time || '').match(TIME_PATTERN);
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
    const timeZone = timeZoneAbbreviation(next.eventAt);
    const timeLabel = String(next.item.time || '').replace(TIME_PATTERN, `${localTime} ${timeZone}`) || 'Horario por confirmar';
    return { ...next, localDay: String(next.item.day || ''), localTime, timeLabel, isLocalToday: localDate === currentLocalDate };
  }

  root.ODTRaidSchedule = { getNext, serverTimeZone: SERVER_TIME_ZONE };
})(window);
