import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { DEFAULT_SYSTEM_PROMPT } from './persona.js';

const INVISIBLE_BIDI_REGEX = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/**
 * ينظف نص ملف .env من الرموز الخفية (مثل علامات اتجاه النص العربي) قبل التحليل.
 */
export function parseEnvContent(rawContent) {
  const cleaned = String(rawContent || '').replace(INVISIBLE_BIDI_REGEX, '');
  return dotenv.parse(cleaned);
}

/**
 * يبحث عن ملف .env (أو أسماء بديلة شائعة مثل env / .env.txt / src/.env) ويحمل قيمه في process.env.
 */
export function loadEnvFiles(cwd = process.cwd(), targetEnv = process.env) {
  const candidates = [
    path.join(cwd, '.env'),
    path.join(cwd, '.env.local'),
    path.join(cwd, 'env'),
    path.join(cwd, '.env.txt'),
    path.join(cwd, 'src', '.env'),
  ];

  // فحص أيضاً أي ملف اسمه ".env" مع مسافات زائدة عن طريق الخطأ
  try {
    for (const entry of fs.readdirSync(cwd)) {
      if (entry.trim() === '.env' && entry !== '.env') {
        candidates.unshift(path.join(cwd, entry));
      }
    }
  } catch {
    // تجاهل أي خطأ في قراءة المجلد
  }

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) continue;

      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseEnvContent(raw);
      for (const [key, value] of Object.entries(parsed)) {
        if (!targetEnv[key]) {
          targetEnv[key] = value;
        }
      }

      return {
        loadedFile: path.relative(cwd, filePath) || path.basename(filePath),
        keysFound: Object.keys(parsed),
      };
    } catch {
      // تجربة المرشح التالي
    }
  }

  return {
    loadedFile: null,
    keysFound: [],
  };
}

const DEFAULT_MODELS = {
  gemini: 'gemini-3.5-flash-lite',
  groq: 'llama-3.3-70b-versatile',
  openai: 'gpt-4o-mini',
  openrouter: 'google/gemini-3.5-flash-lite',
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
    aiModel: (env.AI_MODEL || '').trim() || DEFAULT_MODELS[provider] || 'gemini-3.5-flash-lite',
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
