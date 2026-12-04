// The previous version wrote a demo timetable and sample applications into every browser on its
// first visit. They are recognised here so the student can be offered a way to remove them.
const DEMO_WEEK = {
  'Mon-9 AM': 'Calculus', 'Mon-10 AM': '', 'Mon-2 PM': 'Statistics', 'Mon-3 PM': '', 'Tue-10 AM': 'Economics', 'Tue-11 AM': '',
  'Wed-9 AM': 'Calculus', 'Wed-10 AM': '', 'Wed-2 PM': 'Statistics', 'Wed-3 PM': '', 'Thu-10 AM': 'Economics', 'Thu-11 AM': '',
  'Fri-9 AM': 'Physics Lab', 'Fri-10 AM': '', 'Fri-1 PM': 'Seminar', 'Fri-2 PM': ''
};

const DEMO_ENTRIES = {
  'app-saved-1': 'Brightside Co.|Content Writing Intern',
  'app-saved-2': 'PixelNest|Canva Graphic Designer',
  'app-saved-3': 'Kindle Media|Community Manager',
  'app-applied-1': 'Lumen Labs|UI/UX Design Intern',
  'app-applied-2': 'Orbit Growth|Social Media Marketing Intern',
  'app-applied-3': 'Northwind Studio|Copywriting Intern',
  'app-interview-1': 'Helio Learning|Content Strategy Intern',
  'app-interview-2': 'Brightpath|Marketing Associate',
  'app-offers-1': 'Sparrow Labs|Brand Design Intern',
  'app-rejected-1': 'Vertex Media|Video Editing Intern',
  'app-rejected-2': 'Cobalt Co.|Growth Intern'
};

// Only an untouched demo timetable counts; one changed slot makes it the student's.
export const isDemoWeek = (schedule) => {
  const slots = Object.entries(schedule ?? {});
  return slots.length === Object.keys(DEMO_WEEK).length &&
    slots.every(([key, slot]) => slot?.blocked && DEMO_WEEK[key] === slot.label);
};

export const isDemoEntry = (entry) => DEMO_ENTRIES[entry?.id] === `${entry?.company}|${entry?.title}`;
