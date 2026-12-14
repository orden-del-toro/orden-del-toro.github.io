(function (root) {
  'use strict';

  const SERVER_TIME_ZONE = 'Europe/Paris';
  const SERVER_WEEKDAYS = { monday: 0, tuesday: 1, wednesday: 2, thursday: 3, friday: 4, saturday: 5, sunday: 6 };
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

  function getNext(schedule, now = new Date()) {
    const list = Array.isArray(schedule) ? schedule : [];
    const serverNow = zonedParts(now, SERVER_TIME_ZONE);
    const serverWeekday = new Intl.DateTimeFormat('en-US', { timeZone: SERVER_TIME_ZONE, weekday: 'long' }).format(now).toLowerCase();
    const todayIndex = SERVER_WEEKDAYS[serverWeekday];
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
        const serverDate = new Date(Date.UTC(serverNow.year, serverNow.month - 1, serverNow.day + dayOffset));
        eventAt = dateInZone(serverDate.getUTCFullYear(), serverDate.getUTCMonth() + 1, serverDate.getUTCDate(), hour, minute, SERVER_TIME_ZONE);
        if (eventAt <= now) {
          const nextWeek = new Date(Date.UTC(serverDate.getUTCFullYear(), serverDate.getUTCMonth(), serverDate.getUTCDate() + 7));
          eventAt = dateInZone(nextWeek.getUTCFullYear(), nextWeek.getUTCMonth() + 1, nextWeek.getUTCDate(), hour, minute, SERVER_TIME_ZONE);
        }
      } else {
        const serverDate = new Date(Date.UTC(serverNow.year, serverNow.month - 1, serverNow.day + dayOffset));
        eventAt = dayOffset === 0 ? new Date(now.getTime() + 1) : dateInZone(serverDate.getUTCFullYear(), serverDate.getUTCMonth() + 1, serverDate.getUTCDate(), 0, 0, SERVER_TIME_ZONE);
      }
      candidates.push({ item, index, eventAt });
    });

    candidates.sort((a, b) => a.eventAt - b.eventAt || a.index - b.index);
    const next = candidates[0];
    if (!next) return null;

    const localDay = new Intl.DateTimeFormat('es', { weekday: 'long' }).format(next.eventAt);
    const localDate = [next.eventAt.getFullYear(), next.eventAt.getMonth(), next.eventAt.getDate()].join('-');
    const currentLocalDate = [now.getFullYear(), now.getMonth(), now.getDate()].join('-');
    const localTime = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(next.eventAt);
    const timeLabel = String(next.item.time || '').replace(TIME_PATTERN, `${localTime} (hora local)`) || 'Horario por confirmar';
    return { ...next, localDay, localTime, timeLabel, isLocalToday: localDate === currentLocalDate };
  }

  root.ODTRaidSchedule = { getNext, serverTimeZone: SERVER_TIME_ZONE };
})(window);
