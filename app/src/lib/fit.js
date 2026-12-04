// How well a role fits the student's week. Pure functions: no React, no storage.

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const HOURS = ['8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM'];

const RANK = { fits: 0, check: 1, no: 2 };

const hourStart = (label) => {
  const [number, half] = label.split(' ');
  return ((Number(number) % 12) + (half === 'PM' ? 12 : 0)) * 60;
};
const minutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
const isBlocked = (schedule, day, hour) => Boolean(schedule?.[`${day}-${hour}`]?.blocked);

export const blockedCount = (schedule = {}) => Object.values(schedule).filter((slot) => slot?.blocked).length;

// The class hours a meeting touches. Back-to-back is not a clash.
const classHoursHit = (meeting, schedule) => {
  const start = minutes(meeting.start);
  const end = minutes(meeting.end);
  return HOURS.filter(
    (hour) => isBlocked(schedule, meeting.day, hour) && start < hourStart(hour) + 60 && end > hourStart(hour)
  );
};

// hoursFrom with no hoursTo means "at least that many".
const hoursNote = (job, limit) => {
  if (job.hoursFrom == null) {
    return { id: 'hours', status: 'check', label: 'Hours not stated', text: 'Weekly hours are not stated.' };
  }
  const openEnded = job.hoursTo == null;
  const range = openEnded
    ? `At least ${job.hoursFrom} hrs`
    : job.hoursFrom === job.hoursTo ? `${job.hoursFrom} hrs` : `${job.hoursFrom}–${job.hoursTo} hrs`;
  if (job.hoursFrom > limit) {
    return { id: 'hours', status: 'no', label: `Over your ${limit} hr limit`, text: `${range} a week is over your ${limit}-hour limit.` };
  }
  if (openEnded) {
    return { id: 'hours', status: 'check', label: 'Hours vary', text: `${range} a week, and the total depends on demand.` };
  }
  if (job.hoursTo <= limit) {
    return { id: 'hours', status: 'fits', text: `${range} a week is within your ${limit}-hour limit.` };
  }
  return {
    id: 'hours',
    status: 'check',
    label: `Up to ${job.hoursTo} hrs a week`,
    text: `${range} a week could go over your ${limit}-hour limit.`
  };
};

// meetings: null means the listing does not say; [] means there are none.
// "unstated" marks notes about missing information rather than a possible clash.
const meetingNotes = (job, schedule) => {
  if (job.meetings == null) {
    return [{ id: 'meetings', status: 'check', unstated: true, label: 'Ask about meetings', text: 'Meeting times are not stated. Ask before applying.' }];
  }
  const meetings = job.meetings;
  if (meetings.length === 0) return [{ id: 'meetings', status: 'fits', text: 'No fixed meeting times.' }];
  if (blockedCount(schedule) === 0 && meetings.some((m) => !m.flexible)) {
    return [{ id: 'meetings', status: 'check', unstated: true, label: 'Add your classes', text: 'Add your classes in My week to check these meetings.' }];
  }
  const notes = [];
  for (const meeting of meetings) {
    const hits = classHoursHit(meeting, schedule);
    if (hits.length === 0) continue;
    if (meeting.flexible) {
      notes.push({
        id: 'meetings',
        status: 'check',
        label: `Check ${meeting.label}`,
        text: `${meeting.label} could land on your ${meeting.day} ${hits.join(', ')} class.`
      });
    } else {
      notes.push({
        id: 'meetings',
        status: 'no',
        label: `Clashes ${meeting.day} ${hits[0]}`,
        text: `${meeting.day} ${meeting.start}–${meeting.end} ${meeting.label} overlaps your ${hits.join(', ')} class.`
      });
    }
  }
  return notes.length ? notes : [{ id: 'meetings', status: 'fits', text: "Meetings don't overlap your classes." }];
};

export function getFit(job, { maxHours, remoteOnly, stipendRequired, schedule }) {
  const hours = hoursNote(job, maxHours);
  const meetings = meetingNotes(job, schedule);
  const extras = [];
  if (remoteOnly) {
    extras.push(job.isRemote
      ? { id: 'workMode', status: 'fits', text: 'Remote.' }
      : { id: 'workMode', status: 'no', label: 'Not remote', text: 'Not remote, and you want remote only.' });
  }
  if (stipendRequired) {
    if (job.paid == null) extras.push({ id: 'pay', status: 'check', label: 'Pay not stated', text: 'Pay is not stated. Ask what it pays.' });
    else if (job.paid) extras.push({ id: 'pay', status: 'fits', text: 'Paid.' });
    else extras.push({ id: 'pay', status: 'no', label: 'Unpaid', text: 'Unpaid, and you want paid only.' });
  }

  // The label names the worst problem: a clash first, then possible clashes, hours, missing details.
  const clashFirst = [...meetings, hours, ...extras];
  const checkOrder = [...meetings.filter((n) => !n.unstated), hours, ...meetings.filter((n) => n.unstated), ...extras];
  const worst = clashFirst.find((n) => n.status === 'no') || checkOrder.find((n) => n.status === 'check');
  return {
    status: worst ? worst.status : 'fits',
    label: worst ? worst.label : 'Fits your week',
    notes: [hours, ...meetings, ...extras]
  };
}

// One row per day: each hour is free, a class, a class the role clashes with, or one it might.
export function weekCells(job, schedule) {
  const clash = new Set();
  const maybe = new Set();
  for (const meeting of job.meetings || []) {
    for (const hour of classHoursHit(meeting, schedule)) (meeting.flexible ? maybe : clash).add(`${meeting.day}-${hour}`);
  }
  return DAYS.map((day) => ({
    day,
    cells: HOURS.map((hour) => {
      const key = `${day}-${hour}`;
      let kind = 'free';
      if (isBlocked(schedule, day, hour)) kind = clash.has(key) ? 'clash' : maybe.has(key) ? 'maybe' : 'class';
      return { hour, kind };
    })
  }));
}

export const sortByFit = (jobs, fitOf) => [...jobs].sort((a, b) => RANK[fitOf(a).status] - RANK[fitOf(b).status]);
