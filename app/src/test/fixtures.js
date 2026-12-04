// Roles and a timetable used by the fit tests.
export const sampleWeek = Object.fromEntries(
  ['Mon-9 AM', 'Mon-10 AM', 'Mon-2 PM', 'Mon-3 PM', 'Tue-10 AM', 'Tue-11 AM', 'Wed-9 AM', 'Wed-10 AM', 'Wed-2 PM',
    'Wed-3 PM', 'Thu-10 AM', 'Thu-11 AM', 'Fri-9 AM', 'Fri-10 AM', 'Fri-1 PM', 'Fri-2 PM']
    .map((slot) => [slot, { blocked: true }])
);

export const sampleRoles = {
  standupClash: { isRemote: true, paid: true, hoursFrom: 12, hoursTo: 20, meetings: [{ day: 'Tue', start: '10:00', end: '11:00', label: 'standup' }] },
  fridaySync: { isRemote: true, paid: true, hoursFrom: 10, hoursTo: 10, meetings: [{ day: 'Fri', start: '12:00', end: '18:00', label: 'Friday sync', flexible: true }] },
  weekends: { isRemote: true, paid: true, hoursFrom: 10, hoursTo: 10, meetings: [] },
  openEnded: { isRemote: true, paid: true, hoursFrom: 8, hoursTo: null, meetings: [] }
};
