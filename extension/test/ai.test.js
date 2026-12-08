import { AI_MESSAGES, askAI } from '../src/lib/ai';

const request = { system: 'Answer.', prompt: '{"a":1}', schema: { type: 'object', properties: {}, additionalProperties: false } };
const claude = (extra) => ({ kind: 'claude', model: 'claude-opus-5-5', baseUrl: '', key: 'test-key', ...extra });
const other = (extra) => ({ kind: 'other', model: 'm-1', baseUrl: 'https://api.example.com/v1/', key: 'test-key', ...extra });
const local = (extra) => ({ kind: 'local', model: 'gemma', baseUrl: '', key: '', ...extra });
const good = { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"ok":true}' }] };

function fakeClient(reply = good, error) {
  const calls = {};
  const stream = (name) => (params) => {
    calls[name] = params;
    return { finalMessage: async () => { if (error) throw error; return reply; } };
  };
  const Client = vi.fn(function (options) {
    calls.options = options;
    this.messages = { stream: stream('plain') };
    this.beta = { messages: { stream: stream('beta') } };
  });
  return { Client, calls };
}

const response = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
const chat = (content, finish_reason = 'stop') => response(200, { choices: [{ message: { content }, finish_reason }] });
const fetchOf = (...replies) => replies.reduce((fn, reply) => fn.mockResolvedValueOnce(reply), vi.fn());
const sentBody = (fetchFn, call = 0) => JSON.parse(fetchFn.mock.calls[call][1].body);

describe('asking Claude', () => {
  it('uses the person\'s key in the browser and asks Opus 5.5 with a fallback', async () => {
    const { Client, calls } = fakeClient();
    await expect(askAI(claude(), request, { Client })).resolves.toEqual({ ok: true });
    expect(calls.options).toEqual({ apiKey: 'test-key', dangerouslyAllowBrowser: true });
    expect(calls.beta).toMatchObject({
      model: 'claude-opus-5-5', max_tokens: 16000, system: 'Answer.', messages: [{ role: 'user', content: '{"a":1}' }],
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { format: { type: 'json_schema', schema: request.schema } }
    });
  });

  it('asks Haiku 5.5 without a fallback', async () => {
    const { Client, calls } = fakeClient();
    await askAI(claude({ model: 'claude-haiku-5-5' }), request, { Client });
    expect(calls.beta).toBeUndefined();
    expect(calls.plain).not.toHaveProperty('fallbacks');
    expect(calls.plain).not.toHaveProperty('betas');
  });

  it.each([
    ['a refusal', { stop_reason: 'refusal', content: [] }, 'refused'],
    ['a cut-off reply', { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"ok":' }] }, 'unreadable'],
    ['a reply that is not JSON', { stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }] }, 'unreadable']
  ])('reports %s', async (_, reply, kind) => {
    await expect(askAI(claude(), request, { Client: fakeClient(reply).Client })).rejects.toMatchObject({ kind, message: AI_MESSAGES[kind] });
  });

  it.each([[401, 'key'], [403, 'key'], [402, 'credit'], [429, 'rate'], [500, 'failed'], [undefined, 'network']])(
    'reads error %s as %s', async (status, kind) => {
      const { Client } = fakeClient(good, Object.assign(new Error('x'), { status }));
      await expect(askAI(claude(), request, { Client })).rejects.toMatchObject({ kind });
    });
});

describe('asking an OpenAI-style service', () => {
  it('posts to the chosen address with the key and the schema', async () => {
    const fetchFn = fetchOf(chat('{"ok":true}'));
    await expect(askAI(other(), request, { fetchFn })).resolves.toEqual({ ok: true });
    const [url, options] = fetchFn.mock.calls[0];
    expect(url).toBe('https://api.example.com/v1/chat/completions');
    expect(options.headers.Authorization).toBe('Bearer test-key');
    expect(options.redirect).toBe('error');
    expect(sentBody(fetchFn)).toMatchObject({ model: 'm-1', response_format: { type: 'json_object' } });
    expect(sentBody(fetchFn).messages[0].content).toContain(JSON.stringify(request.schema));
  });

  it('asks once more without response_format when the service rejects it', async () => {
    const fetchFn = fetchOf(response(400, {}), chat('```json\n{"a":1}\n```'));
    await expect(askAI(other(), request, { fetchFn })).resolves.toEqual({ a: 1 });
    expect(sentBody(fetchFn, 1)).not.toHaveProperty('response_format');
  });

  it.each([
    ['a cut-off reply', other(), chat('{"a":', 'length'), 'unreadable'],
    ['an empty reply', other(), response(200, {}), 'unreadable'],
    ['a bad key', other(), response(401, {}), 'key'],
    ['no credit', other(), response(429, { error: { code: 'insufficient_quota' } }), 'credit'],
    ['too many requests', other(), response(429, {}), 'rate'],
    ['a local model refusing the extension', local(), response(403, {}), 'blocked']
  ])('reports %s', async (_, ai, reply, kind) => {
    await expect(askAI(ai, request, { fetchFn: fetchOf(reply) })).rejects.toMatchObject({ kind });
  });

  it('reports an address that cannot be reached', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(askAI(other(), request, { fetchFn })).rejects.toMatchObject({ kind: 'network' });
  });

  it('works with a local model without any key', async () => {
    const fetchFn = fetchOf(chat('{"ok":true}'));
    await askAI(local(), request, { fetchFn });
    expect(fetchFn.mock.calls[0][0]).toBe('http://localhost:11434/v1/chat/completions');
    expect(fetchFn.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });
});

describe('the key', () => {
  it.each([
    ['no AI', { kind: 'none', key: 'test-key' }],
    ['Claude without a key', claude({ key: '' })],
    ['a service without a key', other({ key: '' })],
    ['a service on plain http', other({ baseUrl: 'http://api.example.com/v1' })],
    ['a service without a model', other({ model: '' })],
    ['a host disguised behind localhost', other({ baseUrl: 'http://localhost:x@evil.example/v1' })],
    ['a local model at a disguised host', { kind: 'local', model: 'm', baseUrl: 'http://localhost:x@evil.example/v1', key: '' }],
    ['a name and password in the address', other({ baseUrl: 'https://user:pw@api.example.com/v1' })]
  ])('sends nothing with %s', async (_, ai) => {
    const { Client } = fakeClient();
    const fetchFn = vi.fn();
    await expect(askAI(ai, request, { Client, fetchFn })).rejects.toMatchObject({ kind: 'setup' });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(Client).not.toHaveBeenCalled();
  });

  it('goes only to the chosen service', async () => {
    const claudeFetch = vi.fn();
    await askAI(claude(), request, { Client: fakeClient().Client, fetchFn: claudeFetch });
    expect(claudeFetch).not.toHaveBeenCalled();
    const { Client } = fakeClient();
    await askAI(other(), request, { Client, fetchFn: fetchOf(chat('{}')) });
    expect(Client).not.toHaveBeenCalled();
  });

  it('is never logged or repeated in an error', async () => {
    const spies = ['log', 'info', 'warn', 'error', 'debug'].map((name) => vi.spyOn(console, name).mockImplementation(() => {}));
    const { Client } = fakeClient(good, Object.assign(new Error('bad key test-key'), { status: 401 }));
    const error = await askAI(claude(), request, { Client }).catch((e) => e);
    expect(error.message).not.toContain('test-key');
    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toContain('test-key');
    spies.forEach((spy) => spy.mockRestore());
  });
});
