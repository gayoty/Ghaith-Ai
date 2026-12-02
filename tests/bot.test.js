import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateAiReply } from '../src/ai.js';
import { loadConfig, parseEnvContent, validateConfig } from '../src/config.js';
import { ConversationMemory } from '../src/memory.js';
import { shouldRespondToMessage, splitDiscordMessage, stripBotMention } from '../src/utils.js';

describe('stripBotMention', () => {
  it('removes standard and nickname bot mentions cleanly', () => {
    assert.equal(stripBotMention('<@123456> هلا يا حلو', '123456'), 'هلا يا حلو');
    assert.equal(stripBotMention('مرحبا <@!123456>   كيفك؟', '123456'), 'مرحبا كيفك؟');
    assert.equal(stripBotMention('<@123456>', '123456'), '');
  });
});

describe('shouldRespondToMessage', () => {
  const botId = '999999';

  it('ignores messages from bots', async () => {
    const res = await shouldRespondToMessage(
      {
        author: { bot: true, id: '888' },
        guild: { id: 'g1' },
        mentions: { has: () => true },
      },
      botId
    );
    assert.equal(res.shouldRespond, false);
  });

  it('responds when bot is directly mentioned', async () => {
    const res = await shouldRespondToMessage(
      {
        author: { bot: false, id: '111' },
        guild: { id: 'g1' },
        mentions: { has: (id) => id === botId },
      },
      botId
    );
    assert.equal(res.shouldRespond, true);
    assert.equal(res.repliedMessage, null);
  });

  it('responds when user replies to a bot message without mention', async () => {
    const botMsg = { author: { id: botId }, content: 'أهلاً يا قمر 😘💋' };
    const res = await shouldRespondToMessage(
      {
        author: { bot: false, id: '111' },
        guild: { id: 'g1' },
        mentions: { has: () => false },
        reference: { messageId: 'm1' },
        fetchReference: async () => botMsg,
      },
      botId
    );
    assert.equal(res.shouldRespond, true);
    assert.deepEqual(res.repliedMessage, botMsg);
  });

  it('does not respond when user replies to another human without mentioning bot', async () => {
    const otherUserMsg = { author: { id: '222' }, content: 'رسالة شخص ثاني' };
    const res = await shouldRespondToMessage(
      {
        author: { bot: false, id: '111' },
        guild: { id: 'g1' },
        mentions: { has: () => false },
        reference: { messageId: 'm2' },
        fetchReference: async () => otherUserMsg,
      },
      botId
    );
    assert.equal(res.shouldRespond, false);
  });

  it('respects allowDm setting for direct messages', async () => {
    const dmMessage = {
      author: { bot: false, id: '111' },
      guild: null,
      mentions: { has: () => false },
    };

    assert.equal((await shouldRespondToMessage(dmMessage, botId, { allowDm: true })).shouldRespond, true);
    assert.equal((await shouldRespondToMessage(dmMessage, botId, { allowDm: false })).shouldRespond, false);
  });
});

describe('splitDiscordMessage', () => {
  it('keeps short messages intact and splits long messages under maxLength', () => {
    assert.deepEqual(splitDiscordMessage('أهلاً 😘'), ['أهلاً 😘']);

    const longText = `${'أهلاً يا قمر '.repeat(250)}`;
    const chunks = splitDiscordMessage(longText, 200);
    assert.ok(chunks.length > 1);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= 200);
    }
  });
});

describe('ConversationMemory', () => {
  it('enforces maxMessages limit and TTL expiration', () => {
    const memory = new ConversationMemory({ maxMessages: 3, ttlMs: 1000 });
    memory.append('ch1', 'user', '1', 100);
    memory.append('ch1', 'assistant', '2', 200);
    memory.append('ch1', 'user', '3', 300);
    memory.append('ch1', 'assistant', '4', 400);

    assert.deepEqual(memory.getHistory('ch1', 500), [
      { role: 'assistant', content: '2' },
      { role: 'user', content: '3' },
      { role: 'assistant', content: '4' },
    ]);

    // Expired after TTL
    assert.deepEqual(memory.getHistory('ch1', 2000), []);
  });
});

describe('config and generateAiReply', () => {
  it('strips invisible RTL/BOM characters when parsing .env content', () => {
    const parsed = parseEnvContent('\u200fDISCORD_TOKEN=abc123\n\ufeffAI_API_KEY=key456\u200e\n');
    assert.equal(parsed.DISCORD_TOKEN, 'abc123');
    assert.equal(parsed.AI_API_KEY, 'key456');
  });

  it('validates missing tokens and supports multiple providers', () => {
    const emptyConfig = loadConfig({});
    const errors = validateConfig(emptyConfig);
    assert.equal(errors.length, 2);

    const validConfig = loadConfig({
      DISCORD_TOKEN: 'test-discord-token',
      AI_PROVIDER: 'groq',
      AI_API_KEY: 'test-groq-key',
    });
    assert.deepEqual(validateConfig(validConfig), []);
    assert.equal(validConfig.aiModel, 'llama-3.3-70b-versatile');
  });

  it('formats Gemini requests and parses responses', async () => {
    let capturedUrl = '';
    let capturedOptions = null;

    const fakeFetch = async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return {
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: 'أهلاً يا عسل اموااااح 😘💋✨' }],
              },
            },
          ],
        }),
      };
    };

    const config = loadConfig({
      DISCORD_TOKEN: 'test-token',
      AI_PROVIDER: 'gemini',
      AI_API_KEY: 'gemini-key',
      AI_MODEL: 'gemini-2.5-flash',
    });

    const reply = await generateAiReply({
      config,
      messages: [{ role: 'user', content: 'غيث: هلا!' }],
      fetchImpl: fakeFetch,
    });

    assert.equal(reply, 'أهلاً يا عسل اموااااح 😘💋✨');
    assert.match(capturedUrl, /models\/gemini-2\.5-flash:generateContent$/);
    assert.equal(capturedOptions.headers['x-goog-api-key'], 'gemini-key');
  });

  it('formats OpenAI-compatible requests and parses responses', async () => {
    let capturedUrl = '';
    let capturedBody = null;

    const fakeFetch = async (url, options) => {
      capturedUrl = url;
      capturedBody = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'فديتك يا قمر 😘💕' } }],
        }),
      };
    };

    const config = loadConfig({
      DISCORD_TOKEN: 'test-token',
      AI_PROVIDER: 'groq',
      AI_API_KEY: 'groq-key',
    });

    const reply = await generateAiReply({
      config,
      messages: [{ role: 'user', content: 'أحمد: كيفك؟' }],
      fetchImpl: fakeFetch,
    });

    assert.equal(reply, 'فديتك يا قمر 😘💕');
    assert.equal(capturedUrl, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(capturedBody.messages[0].role, 'system');
    assert.equal(capturedBody.messages[1].content, 'أحمد: كيفك؟');
  });
});
