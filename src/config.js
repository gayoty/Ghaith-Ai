import { DEFAULT_SYSTEM_PROMPT } from './persona.js';

const DEFAULT_MODELS = {
  gemini: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
  openai: 'gpt-4o-mini',
  openrouter: 'google/gemini-2.5-flash',
  custom: 'gpt-4o-mini',
};

const DEFAULT_BASE_URLS = {
  groq: 'https://api.groq.com/openai/v1',
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
};

export function loadConfig(env = process.env) {
  const provider = (env.AI_PROVIDER || 'gemini').trim().toLowerCase();
  const maxHistory = Math.max(2, Number.parseInt(env.MAX_HISTORY || '12', 10) || 12);

  return {
    discordToken: (env.DISCORD_TOKEN || '').trim(),
    aiProvider: provider,
    aiApiKey: (env.AI_API_KEY || '').trim(),
    aiModel: (env.AI_MODEL || '').trim() || DEFAULT_MODELS[provider] || 'gemini-2.5-flash',
    aiBaseUrl: (env.AI_BASE_URL || '').trim() || DEFAULT_BASE_URLS[provider] || '',
    maxHistory,
    allowDm: (env.ALLOW_DM || 'true').trim().toLowerCase() !== 'false',
    botStatus: (env.BOT_STATUS || 'أستنى منشنك عشان أعطيك بوسة 😘💕').trim(),
    systemPrompt: (env.BOT_SYSTEM_PROMPT || '').trim() || DEFAULT_SYSTEM_PROMPT,
  };
}

export function validateConfig(config) {
  const errors = [];

  if (!config.discordToken || config.discordToken === 'your_discord_bot_token_here') {
    errors.push('DISCORD_TOKEN مفقود! ضع توكن بوت الديسكورد في ملف .env أو متغيرات البيئة.');
  }

  if (!config.aiApiKey || config.aiApiKey === 'your_ai_api_key_here') {
    errors.push('AI_API_KEY مفقود! ضع مفتاح API لمزود الذكاء الاصطناعي في ملف .env أو متغيرات البيئة.');
  }

  const supportedProviders = ['gemini', 'groq', 'openai', 'openrouter', 'custom'];
  if (!supportedProviders.includes(config.aiProvider)) {
    errors.push(
      `AI_PROVIDER غير مدعوم ("${config.aiProvider}"). القيم المدعومة: ${supportedProviders.join(', ')}`
    );
  }

  if (config.aiProvider === 'custom' && !config.aiBaseUrl) {
    errors.push('AI_BASE_URL مطلوب عند اختيار AI_PROVIDER=custom.');
  }

  return errors;
}
