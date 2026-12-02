const REQUEST_TIMEOUT_MS = 30_000;

/**
 * يستدعي Google Gemini API عبر REST API بدون مكتبات إضافية.
 */
async function callGemini({ config, messages, fetchImpl }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.aiModel
  )}:generateContent`;

  const contents = messages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.aiApiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: config.systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 1024,
      },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Gemini API error (${response.status}): ${errorText.slice(0, 300)}`);
  }

  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const reply = parts
    .map((part) => part?.text || '')
    .join('')
    .trim();

  if (!reply) {
    throw new Error('Gemini API returned an empty response.');
  }

  return reply;
}

/**
 * يستدعي أي مزود متوافق مع OpenAI Chat Completions (Groq, OpenAI, OpenRouter, Custom).
 */
async function callOpenAICompatible({ config, messages, fetchImpl }) {
  const baseUrl = config.aiBaseUrl.replace(/\/+$/, '');
  const endpoint = `${baseUrl}/chat/completions`;

  const payloadMessages = [
    { role: 'system', content: config.systemPrompt },
    ...messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    })),
  ];

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.aiApiKey}`,
  };

  if (config.aiProvider === 'openrouter') {
    headers['X-Title'] = 'Ghaith AI Discord Bot';
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.aiModel,
      messages: payloadMessages,
      temperature: 0.9,
      max_tokens: 1024,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `${config.aiProvider} API error (${response.status}): ${errorText.slice(0, 300)}`
    );
  }

  const data = await response.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();

  if (!reply) {
    throw new Error(`${config.aiProvider} API returned an empty response.`);
  }

  return reply;
}

/**
 * يولد رد الذكاء الاصطناعي باستخدام المزود المحدد في الإعدادات.
 */
export async function generateAiReply({ config, messages, fetchImpl = fetch }) {
  if (config.aiProvider === 'gemini') {
    return callGemini({ config, messages, fetchImpl });
  }

  return callOpenAICompatible({ config, messages, fetchImpl });
}
