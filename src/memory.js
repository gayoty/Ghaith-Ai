/**
 * مدير ذاكرة محادثات خفيف لكل قناة (Channel) مع تنظيف تلقائي للجلسات القديمة.
 */
export class ConversationMemory {
  constructor({ maxMessages = 12, ttlMs = 30 * 60 * 1000 } = {}) {
    this.maxMessages = maxMessages;
    this.ttlMs = ttlMs;
    this.sessions = new Map();
  }

  getHistory(channelId, now = Date.now()) {
    const session = this.sessions.get(channelId);
    if (!session) return [];

    if (now - session.updatedAt > this.ttlMs) {
      this.sessions.delete(channelId);
      return [];
    }

    return [...session.messages];
  }

  append(channelId, role, content, now = Date.now()) {
    const history = this.getHistory(channelId, now);
    history.push({ role, content });

    const trimmed =
      history.length > this.maxMessages
        ? history.slice(history.length - this.maxMessages)
        : history;

    this.sessions.set(channelId, {
      messages: trimmed,
      updatedAt: now,
    });
  }

  clear(channelId) {
    this.sessions.delete(channelId);
  }

  prune(now = Date.now()) {
    for (const [channelId, session] of this.sessions.entries()) {
      if (now - session.updatedAt > this.ttlMs) {
        this.sessions.delete(channelId);
      }
    }
  }
}
