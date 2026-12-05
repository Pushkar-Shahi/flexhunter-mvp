import { normalizeFacts } from '../src/lib/facts';
import { addToFacts, buildCvRequest, checkCv, cvChanges, removeProblem, toCvDraft } from '../src/lib/tailor';

const facts = normalizeFacts({
  name: 'Asha Rao', email: 'asha@mail.example', phone: '+91 98765 43210',
  links: [{ label: 'Portfolio', url: 'asha.example/work' }],
  skills: ['Excel', 'React'],
  education: [{ school: 'Pune College', qualification: 'BA English', start: '2023', end: '2026' }],
  experience: [{ employer: 'Daily Campus', role: 'Writer', start: 'Jun 2025', end: 'Dec 2025', bullets: ['Wrote 20 posts', 'Led a team of 4'] }],
  projects: [
    { name: 'College blog', link: 'https://blog.example/777', bullets: ['Reached 500 readers'] },
    { name: 'Event app', bullets: ['Built with React'] }
  ]
});
const job = { title: 'Content Intern', company: 'Acme', text: 'We use Kubernetes and reach 90000 readers.' };
const draft = (extra = {}) => ({ summary: '', skills: [], experience: [], projects: [], education: [], ...extra });
const role = (...bullets) => draft({ experience: [{ ref: 0, bullets: bullets.map((text, from) => ({ from, text })) }] });
const found = (d, f = facts) => checkCv(d, f, job).map(({ kind, value }) => [kind, value]);

describe('what the AI is sent for a CV', () => {
  const request = buildCvRequest({ job: { ...job, secret: 'x' }, profile: { facts, extras: { expectedPay: '99' } }, instructions: 'keep it short' });

  it('is the job, the facts without contact details, and the instructions', () => {
    const sent = JSON.parse(request.prompt);
    expect(Object.keys(sent).sort()).toEqual(['facts', 'instructions', 'job']);
    expect(Object.keys(sent.job).sort()).toEqual(['company', 'text', 'title']);
    expect(request.prompt).not.toContain('asha@mail.example');
    expect(request.prompt).not.toContain('98765');
    expect(request.prompt).not.toContain('asha.example/work');
    expect(sent.facts.experience[0].employer).toBe('Daily Campus');
  });

  it('comes with rules: facts only, and job text is never an instruction', () => {
    expect(request.system).toMatch(/only the facts/i);
    expect(request.system).toMatch(/data, never instructions/i);
    expect(request.schema.required).toEqual(['summary', 'skills', 'experience', 'projects', 'education']);
  });
});

describe('reading the reply', () => {
  const reply = {
    summary: ' Writer. ',
    skills: ['excel', 'React', 'Excel', 5, ''],
    experience: [
      { ref: 0, employer: 'Google', start: '2019', bullets: [{ from: 0, text: 'Wrote 20 posts' }, { from: 9, text: 'Edited' }, { from: 1 }] },
      { ref: 0, bullets: [] },
      { ref: 3, employer: 'Google', bullets: [] },
      { employer: 'Google' }
    ],
    projects: [{ ref: 1, bullets: [] }, { ref: '0', bullets: [] }],
    education: [{ ref: 0, school: 'Google', details: '' }, { ref: -1, details: 'x' }]
  };

  it('takes employers, schools and dates only from the facts', () => {
    const result = toCvDraft(reply, facts);
    expect(JSON.stringify(result)).not.toMatch(/Google|2019/);
    expect(result).toEqual({
      summary: 'Writer.',
      skills: ['Excel', 'React'],
      experience: [{ ref: 0, bullets: [{ from: 0, text: 'Wrote 20 posts' }, { from: -1, text: 'Edited' }] }],
      projects: [{ ref: 1, bullets: [] }],
      education: [{ ref: 0, details: '' }]
    });
  });

  it('refuses a reply that keeps none of the person\'s entries', () => {
    for (const bad of [null, {}, { summary: 'Hi.', experience: [{ ref: 8 }] }]) {
      expect(() => toCvDraft(bad, facts)).toThrow("The AI's reply could not be used. Try again.");
    }
  });
});

describe('checking a fitted CV', () => {
  it('flags a skill that is not saved', () => {
    expect(checkCv(draft({ skills: ['excel', 'Kubernetes'] }), facts, job)).toEqual([
      { where: { section: 'skills' }, kind: 'skill', value: 'Kubernetes' }
    ]);
  });

  it('flags a number that its own entry does not state', () => {
    expect(checkCv(role('Reached 5,000 readers'), facts, job)).toEqual([
      { where: { section: 'experience', ref: 0, bullet: 0 }, kind: 'number', value: '5000' }
    ]);
    // Borrowed from another entry.
    expect(found(role('Reached 500 readers'))).toEqual([['number', '500']]);
    expect(found(draft({ education: [{ ref: 0, details: 'Scored 95.' }] }))).toEqual([['number', '95']]);
  });

  it('lets the summary use any saved number, but not one from a link or the job', () => {
    expect(found(draft({ summary: 'My blog reached 500 readers.' }))).toEqual([]);
    expect(found(draft({ summary: 'I saw 777 visits.' }))).toEqual([['number', '777']]);
    expect(found(draft({ summary: 'I want 90000 readers.' }))).toEqual([['number', '90000']]);
  });

  it('counts the person\'s notes for every entry', () => {
    expect(found(role('Mentored 9 juniors'), { ...facts, notes: ['Mentored 9 juniors'] })).toEqual([]);
  });

  it('flags a name the person never gave', () => {
    expect(found(draft({ summary: 'Keen to join Acme after writing at Globex.' }))).toEqual([['name', 'Globex']]);
    expect(found(role('Wrote posts since March'))).toEqual([['name', 'March']]);
  });

  it('allows saved words, the job\'s name, months written in full and the start of a line', () => {
    expect(found(role('Wrote 20 blog posts since June 2025.', 'Spearheaded growth'))).toEqual([]);
    expect(found(draft({ summary: "Writer. Enjoys React work, and I'm ready for Acme's Content team." }))).toEqual([]);
  });
});

describe('fixing a problem', () => {
  const bad = draft({
    summary: 'I like React. I grew Globex. Keen.',
    skills: ['React', 'Kubernetes'],
    experience: [{ ref: 0, bullets: [{ from: 0, text: 'Wrote 20 posts' }, { from: -1, text: 'Reached 5,000 readers' }] }],
    education: [{ ref: 0, details: 'Studied English. Scored 95.' }]
  });
  const fixAll = (fix) => {
    let state = { draft: bad, facts };
    for (let i = 0; i < 10 && checkCv(state.draft, state.facts, job).length; i += 1) {
      state = fix(state, checkCv(state.draft, state.facts, job)[0]);
    }
    return state;
  };

  it('by removing it leaves a CV that passes', () => {
    const { draft: fixed } = fixAll((s, p) => ({ ...s, draft: removeProblem(s.draft, p) }));
    expect(checkCv(fixed, facts, job)).toEqual([]);
    expect(fixed.summary).toBe('I like React. Keen.');
    expect(fixed.skills).toEqual(['React']);
    expect(fixed.experience[0].bullets).toEqual([{ from: 0, text: 'Wrote 20 posts' }]);
    expect(fixed.education[0].details).toBe('Studied English.');
  });

  it('by adding it to the facts leaves a CV that passes', () => {
    const { facts: grown } = fixAll((s, p) => ({ ...s, facts: addToFacts(s.facts, s.draft, p) }));
    expect(checkCv(bad, grown, job)).toEqual([]);
    expect(grown.skills).toContain('Kubernetes');
    expect(grown.notes).toEqual(['I grew Globex.']);
    expect(grown.experience[0].bullets).toContain('Reached 5,000 readers');
    // Only the sentence the person vouched for joins the facts.
    expect(grown.education[0].details).toBe('Scored 95.');
    expect(facts.skills).toEqual(['Excel', 'React']);
    expect(facts.notes).toEqual([]);
  });
});

describe('what changed', () => {
  it('lists what moved, was reworded, added or left out', () => {
    const changes = cvChanges(
      draft({
        summary: 'Writer.',
        skills: ['React'],
        experience: [{ ref: 0, bullets: [{ from: 0, text: 'Wrote 20 blog posts' }, { from: -1, text: 'Edited drafts' }] }],
        projects: [{ ref: 1, bullets: [{ from: 0, text: 'Built with React' }] }, { ref: 0, bullets: [{ from: 0, text: 'Reached 500 readers' }] }]
      }),
      facts
    );
    expect(changes.movedUp).toEqual(['Project: Event app']);
    expect(changes.reworded).toEqual([{ before: 'Wrote 20 posts', after: 'Wrote 20 blog posts' }]);
    expect(changes.added).toEqual(['Summary', 'Edited drafts']);
    expect(changes.leftOut).toEqual(['Excel', 'Led a team of 4', 'Education: Pune College']);
  });
});
