// How new a role is to this visitor, and how old the list is.
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export const isNew = (job, previousVisit) =>
  Boolean(previousVisit && job.postedAt && Date.parse(job.postedAt) > Date.parse(previousVisit));

export function updatedLabel(fetchedAt, now) {
  if (!fetchedAt) return 'Feed not available yet';
  const days = Math.round((startOfDay(now) - startOfDay(new Date(fetchedAt))) / 86400000);
  if (days <= 0) return 'Updated today';
  if (days === 1) return 'Updated yesterday';
  return days <= 3 ? `Updated ${days} days ago` : `Last updated ${days} days ago`;
}
