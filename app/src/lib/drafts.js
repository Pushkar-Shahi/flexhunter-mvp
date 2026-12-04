// Email drafts built only from what the student entered. Nothing is sent from the app.
const KINDS = {
  interview: {
    heading: 'Draft Interview Follow-Up',
    subject: (title) => `Thank you: ${title} interview`,
    paragraph: (title) => `Thank you for speaking with me about the ${title} role. Please let me know if you need anything else from me.`
  },
  offers: {
    heading: 'Draft Reply Email',
    subject: (title) => `Re: ${title} offer`,
    paragraph: (title) => `Thank you for offering me the ${title} role. Before I confirm, could you share the weekly hours, meeting times, pay, start date and duration in writing?`
  },
  followUp: {
    heading: 'Draft Follow-Up Email',
    subject: (title) => `Following up: ${title} application`,
    paragraph: (title) => `I applied for the ${title} role and wanted to follow up. I am still very interested.`
  }
};

export function buildDraft({ title, company, status }, { name = '', portfolio = '' }) {
  const kind = KINDS[status] ?? KINDS.followUp;
  const who = name.trim() || '[Your name]';
  const signature = [who, portfolio.trim()].filter(Boolean).join('\n');
  return {
    heading: kind.heading,
    subject: `${kind.subject(title)} — ${who}`,
    body: `Dear ${company} team,\n\n${kind.paragraph(title)}\n\nRegards,\n${signature}`
  };
}
