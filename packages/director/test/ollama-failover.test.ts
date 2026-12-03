import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_OLLAMA_MODEL,
  FailoverProvider,
  LlmClient,
  OllamaProvider,
  OpenAIProvider,
  PROMPT_FIXTURES,
  providerFromEnv,
} from '../src/index.ts';

const P6_VARS = {
  modifier_library: [{ id: 'low_fog', name: 'Low fog' }],
  last_seven_modifiers: [],
  date: '2026-12-03',
  seed_draw: { lens: 'mystery', weather_season: 'first_snow' },
};

test('OllamaProvider sends native /api/chat payload with 4B model, json format, and maps usage as local ($0 cost)', async () => {
  const seen: { url: string; body: Record<string, unknown>; auth?: string }[] = [];
  const fake = (async (url: string | URL, init?: RequestInit) => {
    seen.push({
      url: String(url),
      body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      auth: (init?.headers as Record<string, string>)?.authorization,
    });
    return new Response(
      JSON.stringify({
        model: 'gemma3:4b',
        message: { content: JSON.stringify(PROMPT_FIXTURES.P6) },
        prompt_eval_count: 140,
        eval_count: 35,
      }),
      { status: 200 },
    );
  }) as unknown as typeof fetch;

  const ollama = new OllamaProvider({ fetchImpl: fake, baseUrl: 'http://127.0.0.1:11434/', model: 'gemma3:4b' });
  assert.equal(ollama.name, 'ollama');
  const res = await ollama.call({ model: 'ignored-primary', system: 'sys', prompt: 'hi', maxTokens: 250 });

  assert.equal(seen[0]!.url, 'http://127.0.0.1:11434/api/chat');
  assert.equal(seen[0]!.body['model'], 'gemma3:4b');
  assert.equal(seen[0]!.body['stream'], false);
  assert.deepEqual(seen[0]!.body['format'], 'json');
  assert.deepEqual(seen[0]!.body['options'], { num_predict: 250 });
  assert.deepEqual(res.usage, { inputTokens: 140, outputTokens: 35, cachedTokens: 0 });
  assert.equal(res.model, 'gemma3:4b');
  assert.equal(res.local, true);

  await assert.rejects(
    new OllamaProvider({ fetchImpl: (async () => new Response('down', { status: 503 })) as unknown as typeof fetch }).call({ model: 'm', system: '', prompt: 'p', maxTokens: 10 }),
    /ollama http 503/,
  );
  await assert.rejects(
    new OllamaProvider({ fetchImpl: (async () => new Response(JSON.stringify({ message: { content: '  ' } }), { status: 200 })) as unknown as typeof fetch }).call({ model: 'm', system: '', prompt: 'p', maxTokens: 10 }),
    /ollama returned no text/,
  );
});

test('FailoverProvider replaces non-working OpenAI with 4B Ollama and shifts back automatically when OpenAI recovers', async () => {
  let openaiWorking = true;
  let openaiHits = 0;
  let ollamaHits = 0;
  let clock = 1_000;
  const switches: { from: string; to: string; reason: string }[] = [];

  const openaiFetch = (async () => {
    openaiHits++;
    if (!openaiWorking) {
      return new Response('service unavailable', { status: 503 });
    }
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(PROMPT_FIXTURES.P6) } }],
        usage: { prompt_tokens: 120, completion_tokens: 40 },
      }),
      { status: 200 },
    );
  }) as unknown as typeof fetch;

  const ollamaFetch = (async (_url: string | URL, init?: RequestInit) => {
    ollamaHits++;
    const reqBody = JSON.parse(String(init?.body ?? '{}')) as { model: string };
    assert.equal(reqBody.model, DEFAULT_OLLAMA_MODEL);
    return new Response(
      JSON.stringify({
        model: reqBody.model,
        message: {
          content: JSON.stringify({
            ...(PROMPT_FIXTURES.P6 as Record<string, unknown>),
            flavour_line: 'Served by local 4B Ollama.',
          }),
        },
        prompt_eval_count: 110,
        eval_count: 32,
      }),
      { status: 200 },
    );
  }) as unknown as typeof fetch;

  const failover = new FailoverProvider({
    primary: new OpenAIProvider({ apiKey: 'sk-test', fetchImpl: openaiFetch }),
    fallback: new OllamaProvider({ fetchImpl: ollamaFetch, model: DEFAULT_OLLAMA_MODEL }),
    fallbackModel: DEFAULT_OLLAMA_MODEL,
    recoveryMs: 10_000,
    now: () => clock,
    onSwitch: (ev) => switches.push(ev),
  });

  const client = new LlmClient({
    provider: failover,
    model: 'gpt-4o-mini',
    pricing: { default: { inPerM: 1, outPerM: 5, cachedPerM: 0.1 }, models: {} },
    now: () => clock,
  });

  // 1. OpenAI working -> served by OpenAI
  const r1 = await client.complete('P6', P6_VARS);
  assert.equal(r1.ok, true);
  assert.equal(failover.active, 'primary');
  assert.equal(openaiHits, 1);
  assert.equal(ollamaHits, 0);
  assert.equal(r1.records[0]!.model, 'gpt-4o-mini');
  assert.ok(r1.records[0]!.costUsd > 0);

  // 2. OpenAI breaks -> seamlessly switches to 4B Ollama on the exact same request with $0 cost
  openaiWorking = false;
  clock += 1_000;
  const r2 = await client.complete('P6', P6_VARS);
  assert.equal(r2.ok, true);
  assert.equal(failover.active, 'fallback');
  assert.equal(failover.activeProviderName, 'ollama');
  assert.equal(openaiHits, 2);
  assert.equal(ollamaHits, 1);
  assert.equal(r2.records[0]!.model, DEFAULT_OLLAMA_MODEL);
  assert.equal(r2.records[0]!.costUsd, 0);
  assert.equal((r2.json as { flavour_line: string }).flavour_line, 'Served by local 4B Ollama.');

  // 3. Inside recovery cooldown (3s < 10s) -> stays on local 4B Ollama without hitting broken OpenAI
  clock += 3_000;
  const r3 = await client.complete('P6', P6_VARS);
  assert.equal(r3.ok, true);
  assert.equal(openaiHits, 2);
  assert.equal(ollamaHits, 2);

  // 4. Cooldown expires & OpenAI is working again -> automatically shifts back to OpenAI
  openaiWorking = true;
  clock += 10_000;
  const r4 = await client.complete('P6', P6_VARS);
  assert.equal(r4.ok, true);
  assert.equal(failover.active, 'primary');
  assert.equal(failover.activeProviderName, 'openai');
  assert.equal(openaiHits, 3);
  assert.equal(ollamaHits, 2);
  assert.equal(r4.records[0]!.model, 'gpt-4o-mini');
  assert.ok(r4.records[0]!.costUsd > 0);

  assert.deepEqual(
    switches.map((s) => `${s.from}->${s.to}`),
    ['openai->ollama', 'ollama->openai'],
  );
});

test('OpenAI requestTimeoutMs aborts hung OpenAI fetches so FailoverProvider serves via 4B Ollama within client timeout', async () => {
  const hangingFetch = ((_url: string | URL, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? new Error('aborted')));
    })) as unknown as typeof fetch;

  const ollamaFetch = (async () =>
    new Response(
      JSON.stringify({
        model: 'qwen3:4b',
        message: { content: JSON.stringify(PROMPT_FIXTURES.P6) },
      }),
      { status: 200 },
    )) as unknown as typeof fetch;

  const failover = new FailoverProvider({
    primary: new OpenAIProvider({ apiKey: 'sk-test', fetchImpl: hangingFetch, requestTimeoutMs: 25 }),
    fallback: new OllamaProvider({ fetchImpl: ollamaFetch, model: 'qwen3:4b' }),
    fallbackModel: 'qwen3:4b',
  });

  const client = new LlmClient({ provider: failover, model: 'gpt-4o-mini', timeoutMs: 2_000 });
  const res = await client.complete('P6', P6_VARS);
  assert.equal(res.ok, true);
  assert.equal(failover.active, 'fallback');
  assert.equal(res.records[0]!.model, 'qwen3:4b');
  assert.equal(res.records[0]!.costUsd, 0);
});

test('providerFromEnv supports ollama, openai-ollama failover, runtime auto-fallback, and opt-out', () => {
  const env = (o: Record<string, string>) => (k: string): string | undefined => o[k];

  // Explicit ollama mode requires no cloud API key
  const direct = providerFromEnv(env({ LLM_PROVIDER: 'ollama' }));
  assert.ok('provider' in direct && direct.provider instanceof OllamaProvider && direct.model === DEFAULT_OLLAMA_MODEL);

  // openai-ollama with OpenAI credentials builds FailoverProvider
  const hybrid = providerFromEnv(env({ LLM_PROVIDER: 'openai-ollama', OPENAI_API_KEY: 'sk-1', LLM_MODEL: 'gpt-4o-mini', OLLAMA_MODEL: 'qwen3:4b' }));
  assert.ok('provider' in hybrid && hybrid.provider instanceof FailoverProvider && hybrid.model === 'gpt-4o-mini');

  // Runtime entrypoints pass ollamaFallback: true -> missing OPENAI_API_KEY falls back to Ollama instead of erroring
  const noKeyRuntime = providerFromEnv(env({ LLM_PROVIDER: 'openai', LLM_MODEL: 'gpt-4o-mini' }), { ollamaFallback: true });
  assert.ok('provider' in noKeyRuntime && noKeyRuntime.provider instanceof OllamaProvider && noKeyRuntime.model === DEFAULT_OLLAMA_MODEL);

  // OLLAMA_FALLBACK=0 disables automatic fallback even when ollamaFallback: true is passed
  const disabled = providerFromEnv(env({ LLM_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-1', LLM_MODEL: 'gpt-4o-mini', OLLAMA_FALLBACK: '0' }), { ollamaFallback: true });
  assert.ok('provider' in disabled && disabled.provider instanceof OpenAIProvider);
  assert.equal(DEFAULT_OLLAMA_BASE_URL, 'http://127.0.0.1:11434');
});
