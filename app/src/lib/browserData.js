// A portfolio link the old demo filled in by itself; never treat it as the student's.
const OLD_DEMO_PORTFOLIO = 'https://behance.net/tanmay-portfolio';
export const ownPortfolio = (link) => (typeof link === 'string' && link !== OLD_DEMO_PORTFOLIO ? link : '');

const parse = (key, fallback) => {
  const saved = localStorage.getItem(key);
  if (!saved) return fallback;
  try {
    return JSON.parse(saved) || fallback;
  } catch (error) {
    console.error(error);
    return fallback;
  }
};

// The student's data as App last saved it in this browser. Shared by every open tab.
export const readBrowserData = () => ({
  applications: parse('flexhunter_exact_apps', []),
  schedule: parse('flexhunter_schedule', {}),
  maxHours: Number(localStorage.getItem('flexhunter_exact_hours')) || 15,
  stipendRequired: localStorage.getItem('flexhunter_stipend_req') === 'true',
  name: localStorage.getItem('flexhunter_name') || '',
  portfolio: ownPortfolio(localStorage.getItem('flexhunter_portfolio_link'))
});
