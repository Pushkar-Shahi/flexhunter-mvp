// Talks to the AI the person chose, with their key, and to nobody else. Nothing here is logged.
import Anthropic from '@anthropic-ai/sdk';

export const AI_MESSAGES = {
  setup: 'Connect an AI in FlexHunter setup first.',
  key: 'The AI service did not accept your key. Check it in setup.',
  credit: 'Your AI account has no credit left.',
  rate: 'The AI service says there are too many requests. Wait a minute and try again.',
  refused: 'The AI declined this request.',
  unreadable: "The AI's reply could not be used. Try again.",
  blocked: 'Your local model refused the extension. For Ollama, set OLLAMA_ORIGINS to chrome-extension://* and restart it.',
  network: 'Could not reach the AI service.',
  failed: 'The AI service returned an error.'
};

export class AIError extends Error {
  constructor(kind) {
    super(AI_MESSAGES[kind]);
    this.name = 'AIError';
    this.kind = kind;
  }
}

export const LOCAL_URL = 'http://localhost:11434/v1';
// The facts and the key only travel encrypted, or stay on this computer. The address is parsed, so
// "http://localhost:x@elsewhere" is seen for the host it really names; a name or password in it is refused.
export function isSafeAddress(url) {
  let address;
  try {
    address = new URL(url);
  } catch {
    return false;
  }
  if (address.username || address.password) return false;
  return address.protocol === 'https:' || (address.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(address.hostname));
}
const FALLBACK_MODEL = 'claude-opus-5-5';

const kindOfStatus = (status) => {
  if (status === 401 || status === 403) return 'key';
  if (status === 402) return 'credit';
  if (status === 429) return 'rate';
  return status ? 'failed' : 'network';
};

function parseReply(text) {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    throw new AIError('unreadable');
  }
}

async function askClaude(ai, { system, prompt, schema }, Client) {
  const base = {
    model: ai.model,
    max_tokens: 16000,
    system,
    messages: [{ role: 'user', content: prompt }],
    output_config: { format: { type: 'json_schema', schema } }
  };
  let reply;
  try {
    const client = new Client({ apiKey: ai.key, dangerouslyAllowBrowser: true });
    // If Opus declines, Anthropic reruns the request on another Claude model. Haiku has no such fallback.
    const stream = ai.model === FALLBACK_MODEL
      ? client.beta.messages.stream({ ...base, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : client.messages.stream(base);
    reply = await stream.finalMessage();
  } catch (error) {
    throw new AIError(error?.type === 'billing_error' ? 'credit' : kindOfStatus(error?.status));
  }
  if (reply.stop_reason === 'refusal') throw new AIError('refused');
  if (reply.stop_reason === 'max_tokens') throw new AIError('unreadable');
  return parseReply(reply.content.filter((block) => block.type === 'text').map((block) => block.text).join(''));
}

async function kindOfResponse(ai, response) {
  if (ai.kind === 'local' && response.status === 403) return 'blocked';
  if (response.status === 429 && (await response.text()).includes('insufficient_quota')) return 'credit';
  return kindOfStatus(response.status);
}

async function askCompatible(ai, { system, prompt, schema }, fetchFn) {
  const url = `${(ai.baseUrl || LOCAL_URL).replace(/\/+$/, '')}/chat/completions`;
  const messages = [
    { role: 'system', content: `${system}\nReply with one JSON object that matches this JSON Schema, and nothing else:\n${JSON.stringify(schema)}` },
    { role: 'user', content: prompt }
  ];
  const send = (extra) =>
    fetchFn(url, {
      method: 'POST',
      // A redirect could carry the key to another address.
      redirect: 'error',
      headers: { 'content-type': 'application/json', ...(ai.key && { Authorization: `Bearer ${ai.key}` }) },
      body: JSON.stringify({ model: ai.model, messages, ...extra })
    });
  let response;
  try {
    response = await send({ response_format: { type: 'json_object' } });
    // Some services do not know response_format and refuse the whole request.
    if (response.status === 400) response = await send({});
  } catch {
    throw new AIError('network');
  }
  if (!response.ok) throw new AIError(await kindOfResponse(ai, response));
  let choice;
  try {
    [choice] = (await response.json()).choices;
  } catch {
    throw new AIError('unreadable');
  }
  if (choice?.finish_reason === 'length') throw new AIError('unreadable');
  return parseReply(String(choice?.message?.content ?? ''));
}

export async function askAI(ai, request, { Client = Anthropic, fetchFn = (...args) => fetch(...args) } = {}) {
  if (ai.kind === 'claude' && ai.key) return askClaude(ai, request, Client);
  const ready =
    (ai.kind === 'local' && ai.model && isSafeAddress(ai.baseUrl || LOCAL_URL)) ||
    (ai.kind === 'other' && ai.key && ai.model && isSafeAddress(ai.baseUrl));
  if (!ready) throw new AIError('setup');
  return askCompatible(ai, request, fetchFn);
}
