// Tracker entries for roles from the job list, matched by role id (never by title).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STAGE = { saved: 'Saved', applied: 'Applied', interview: 'Interview', offers: 'Offer', rejected: 'Closed' };

// Today on this device, as YYYY-MM-DD.
export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// '2026-12-04' -> '4 Dec'
export const shortDate = (iso) => {
  const [, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
};

const newEntry = (job, status, today) => ({
  id: `app-${job.id}`,
  jobId: job.id,
  title: job.title,
  company: job.company,
  applyLink: job.applyLink,
  stipend: job.payText,
  status,
  dateMeta: `${STAGE[status]} ${shortDate(today)}`,
  pill: '',
  pillType: 'neutral'
});

export const entryFor = (applications, job) => applications.find((entry) => entry.jobId === job.id);

export const saveLabel = (entry) => (entry ? STAGE[entry.status] ?? 'Saved' : 'Save to Board');

// Save, or take back a save. Anything past Saved is left alone.
export function toggleSaved(applications, job, today) {
  const entry = entryFor(applications, job);
  if (!entry) return [newEntry(job, 'saved', today), ...applications];
  if (entry.status === 'saved') return applications.filter((other) => other !== entry);
  return applications;
}

// The student says they applied.
export function markApplied(applications, job, today) {
  const entry = entryFor(applications, job);
  if (!entry) return [newEntry(job, 'applied', today), ...applications];
  if (entry.status !== 'saved') return applications;
  const moved = { ...entry, status: 'applied', dateMeta: `Applied ${shortDate(today)}`, pill: '', pillType: 'neutral' };
  return applications.map((other) => (other === entry ? moved : other));
}
