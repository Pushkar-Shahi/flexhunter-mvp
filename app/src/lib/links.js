// Saved entries can come from an imported file, so a link is only used if it is https.
const safeLink = (url) => {
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

// Roles from the job list carry applyLink; applications the student typed in carry jobLink.
export const entryLink = (entry) => safeLink(entry.applyLink) ?? safeLink(entry.jobLink);
