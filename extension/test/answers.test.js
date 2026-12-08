import { buildAnswerRequest, checkAnswers, NOT_IN_SETUP } from '../src/lib/answers';
import { normalizeFacts } from '../src/lib/facts';

const profile = {
  facts: normalizeFacts({
    name: 'Asha Rao', email: 'asha@mail.example', phone: '+91 98765 43210', city: 'Pune', skills: ['Excel', 'Canva'],
    links: [{ label: 'Portfolio', url: 'asha.example/work' }],
    projects: [{ name: 'Blog', link: 'https://blog.example', bullets: ['Reached 500 readers'] }]
  }),
  extras: { expectedPay: '', startDate: '1 Jan 2027', hoursPerWeek: '15', workPermission: 'Yes, Indian citizen' }
};
const job = { title: 'Content Writer', company: 'Acme', text: 'Write for Globex readers.' };
const field = (id, kind, extra = {}) => ({ id, label: id, kind, options: [], required: false, current: [], maxLength: null, ...extra });
const answer = (fieldOrFields, ...values) => {
  const fields = [fieldOrFields].flat();
  return checkAnswers({ answers: [{ id: fields[0].id, values }] }, fields, profile, job)[0];
};
const blank = { values: [], status: 'blank', note: NOT_IN_SETUP, tick: false };

describe('what the AI is sent', () => {
  const request = buildAnswerRequest({
    fields: [field('f1', 'text', { current: ['typed-on-page'] })],
    job: { title: 'Writer', company: 'Acme', text: 'Write.', secret: 'x' },
    profile,
    instructions: 'short answers'
  });

  it('is only the field list, the job, the facts and the instructions', () => {
    const sent = JSON.parse(request.prompt);
    expect(Object.keys(sent).sort()).toEqual(['extras', 'facts', 'fields', 'instructions', 'job']);
    expect(sent.job).toEqual({ title: 'Writer', company: 'Acme', text: 'Write.' });
    expect(request.prompt).not.toContain('typed-on-page');
  });

  it('comes with rules: facts only, and page text is never an instruction', () => {
    expect(request.system).toMatch(/only from the facts/i);
    expect(request.system).toMatch(/data, never instructions/i);
    expect(request.schema.additionalProperties).toBe(false);
  });
});

describe('checking the reply', () => {
  it('keeps only listed fields, and says which were left blank', () => {
    const drafts = checkAnswers({ answers: [{ id: 'zz', values: ['x'] }] }, [field('f1', 'text')], profile);
    expect(drafts).toEqual([{ id: 'f1', ...blank }]);
    expect(checkAnswers(null, [field('f1', 'text')], profile)).toHaveLength(1);
  });

  it('accepts only listed choices', () => {
    const radio = field('r', 'radio', { options: ['Yes', 'No'] });
    expect(answer(radio, 'Maybe')).toMatchObject(blank);
    expect(answer(radio, 'Yes', 'No').values).toEqual(['Yes']);
    expect(answer(field('c', 'checks', { options: ['Excel', 'Canva'] }), 'canva', 'Photoshop', 'Excel')).toMatchObject({
      values: ['Canva', 'Excel'], status: 'ok', tick: true
    });
  });

  it('ticks a choice only when the setup says it', () => {
    expect(answer(field('s', 'select', { options: ['Mumbai', 'Pune'] }), 'pune')).toMatchObject({ values: ['Pune'], status: 'ok', tick: true });
    // A bare yes or no is never backed by the setup, even when some saved text contains "yes".
    expect(answer(field('r', 'radio', { options: ['Yes', 'No'] }), 'yes')).toMatchObject({
      values: ['Yes'], status: 'check', tick: false, note: 'check: your setup does not say this'
    });
    expect(answer(field('s', 'select', { options: ['Bachelor\'s', 'Master\'s'] }), 'Master\'s')).toMatchObject({ status: 'check', tick: false });
  });

  it('unticks a choice that states a number the person never gave', () => {
    const select = field('s', 'select', { options: ['10 hours', '40 hours'] });
    expect(answer(select, '40 hours')).toMatchObject({ status: 'check', tick: false });
  });

  it('only ever fills the saved email, phone and links', () => {
    expect(answer(field('e', 'email'), 'someone@else.example')).toMatchObject(blank);
    expect(answer(field('e', 'email'), 'Asha@mail.example')).toMatchObject({ values: ['asha@mail.example'], tick: true });
    expect(answer(field('t', 'tel'), '9876543210')).toMatchObject({ values: ['9876543210'], status: 'ok' });
    expect(answer(field('t', 'tel'), '9999999999')).toMatchObject(blank);
    expect(answer(field('u', 'url'), 'https://asha.example/work/')).toMatchObject({ values: ['https://asha.example/work'], status: 'ok' });
    expect(answer(field('u', 'url'), 'https://other.example')).toMatchObject(blank);
    expect(answer(field('w', 'text'), '+91 98765 43210')).toMatchObject({ status: 'ok' });
  });

  it('leaves a number or date blank when the setup does not hold it', () => {
    expect(answer(field('n', 'number'), '10000')).toMatchObject(blank);
    expect(answer(field('n', 'number'), '15')).toMatchObject({ status: 'ok', tick: true });
    // 500 is a fact about a blog, not an answer to whatever this box asks.
    expect(answer(field('n', 'number'), '500')).toMatchObject({ status: 'check', tick: false });
    expect(answer(field('d', 'date'), '2027-01-01')).toMatchObject({ status: 'ok', tick: true });
    expect(answer(field('d', 'date'), '2027-02-01')).toMatchObject({ status: 'check', tick: false });
    expect(answer(field('d', 'date'), '2031-01-01')).toMatchObject(blank);
    expect(answer(field('d', 'date'), 'soon')).toMatchObject(blank);
  });

  it('flags written answers with a new number, or too long for the box', () => {
    expect(answer(field('w', 'long', { maxLength: 200 }), 'I grew it to 900 readers')).toMatchObject({
      status: 'check', tick: false, note: 'check: "900" is not in your setup'
    });
    expect(answer(field('w', 'long'), 'My blog reached 500 readers.')).toMatchObject({ status: 'ok', tick: true, note: '' });
    expect(answer(field('w', 'long'), 'I led a team at Google.')).toMatchObject({
      status: 'check', tick: false, note: 'check: "Google" is not in your setup'
    });
    // The job's own company and title may be named; other names in the job text may not.
    expect(answer(field('w', 'long'), "I'd love to join Acme as a Content Writer.")).toMatchObject({ status: 'ok', tick: true });
    expect(answer(field('w', 'long'), 'I read Globex every week.')).toMatchObject({ status: 'check' });
    const long = answer(field('w', 'long', { maxLength: 5 }), 'Writing');
    expect(long.tick).toBe(false);
    expect(long.note).toBe('too long: 7 of 5');
  });

  it('does not count digits inside a project link as a fact', () => {
    const linked = { ...profile, facts: normalizeFacts({ projects: [{ name: 'Blog', link: 'https://blog.example/777' }] }) };
    const [draft] = checkAnswers({ answers: [{ id: 'w', values: ['I had 777 readers'] }] }, [field('w', 'long')], linked);
    expect(draft.status).toBe('check');
  });

  it('never ticks a field that already holds something, or a lone tick box', () => {
    expect(answer(field('c', 'text', { current: ['Pune'] }), 'Pune')).toMatchObject({ status: 'ok', tick: false });
    expect(answer(field('k', 'check'), 'yes')).toMatchObject({ values: ['yes'], status: 'check', tick: false });
    expect(answer(field('k', 'check'), 'no')).toMatchObject(blank);
  });
});
