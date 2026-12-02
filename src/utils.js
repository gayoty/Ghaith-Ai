const DISCORD_MAX_LENGTH = 2000;

/**
 * يزيل منشن البوت من نص الرسالة ليصل للذكاء الاصطناعي بشكل نظيف.
 */
export function stripBotMention(content, botId) {
  if (!content || !botId) return (content || '').trim();
  const mentionRegex = new RegExp(`<@!?${botId}>`, 'g');
  return content.replace(mentionRegex, '').replace(/\s+/g, ' ').trim();
}

/**
 * يتحقق هل يجب على البوت الرد على هذه الرسالة (منشن مباشر أو رد على رسالة البوت أو رسالة خاصة).
 */
export async function shouldRespondToMessage(message, botId, { allowDm = true } = {}) {
  if (!message || !botId) {
    return { shouldRespond: false, repliedMessage: null };
  }

  // تجاهل رسائل البوتات (بما فيها البوت نفسه)
  if (message.author?.bot) {
    return { shouldRespond: false, repliedMessage: null };
  }

  // الرسائل الخاصة (DM)
  const isDm = !message.guild;
  if (isDm) {
    return { shouldRespond: allowDm, repliedMessage: null };
  }

  // التحقق من وجود منشن مباشر للبوت (مع تجاهل @everyone و @here والرتب)
  const isMentioned = Boolean(
    message.mentions?.has?.(botId, {
      ignoreEveryone: true,
      ignoreRoles: true,
      ignoreRepliedUser: false,
    })
  );

  // التحقق مما إذا كانت الرسالة رداً (Reply) على إحدى رسائل البوت
  let repliedMessage = null;
  let isReplyToBot = false;

  if (message.reference?.messageId) {
    try {
      repliedMessage = await message.fetchReference();
      isReplyToBot = repliedMessage?.author?.id === botId;
    } catch {
      // قد تكون الرسالة الأصلية محذوفة أو لا يمكن جلبها
      repliedMessage = null;
    }
  }

  return {
    shouldRespond: isMentioned || isReplyToBot,
    repliedMessage: isReplyToBot ? repliedMessage : null,
  };
}

/**
 * يقسم النص الطويل إلى أجزاء لا تتجاوز حد ديسكورد (2000 حرف) بشكل مرتب.
 */
export function splitDiscordMessage(text, maxLength = DISCORD_MAX_LENGTH) {
  const clean = (text || '').trim();
  if (!clean) return [];
  if (clean.length <= maxLength) return [clean];

  const chunks = [];
  let remaining = clean;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt < Math.floor(maxLength * 0.5)) {
      splitAt = remaining.lastIndexOf(' ', maxLength);
    }
    if (splitAt <= 0) {
      splitAt = maxLength;
    }

    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks;
}
