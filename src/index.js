import fs from 'node:fs';
import { ActivityType, Client, Events, GatewayIntentBits, Partials } from 'discord.js';
import { generateAiReply } from './ai.js';
import { loadConfig, loadEnvFiles, validateConfig } from './config.js';
import { ConversationMemory } from './memory.js';
import { EMPTY_MENTION_PROMPT, ERROR_FALLBACK_REPLY } from './persona.js';
import { shouldRespondToMessage, splitDiscordMessage, stripBotMention } from './utils.js';

const envInfo = loadEnvFiles();
const config = loadConfig();
const configErrors = validateConfig(config);

if (configErrors.length > 0) {
  console.error('❌ خطأ في الإعدادات:');
  for (const err of configErrors) {
    console.error(`  - ${err}`);
  }

  console.error(`\n🔍 تشخيص سريع (المجلد الحالي: ${process.cwd()}):`);
  if (envInfo.loadedFile) {
    console.error(`  - تم العثور على الملف: "${envInfo.loadedFile}"`);
    console.error(
      `  - المفاتيح المقروءة بداخله: ${
        envInfo.keysFound.length > 0 ? envInfo.keysFound.join(', ') : '(الملف فارغ أو صيغته غير صحيحة)'
      }`
    );
  } else {
    let envLikeFiles = [];
    try {
      envLikeFiles = fs
        .readdirSync(process.cwd())
        .filter((name) => name.toLowerCase().includes('env'));
    } catch {
      envLikeFiles = [];
    }
    console.error(
      `  - لم يتم العثور على ملف .env. الملفات المشابهة الموجودة: ${
        envLikeFiles.length > 0 ? envLikeFiles.join(', ') : '(لا يوجد)'
      }`
    );
  }

  console.error('\n💡 تأكد أن ملف .env موجود في المجلد الرئيسي وبداخله DISCORD_TOKEN و AI_API_KEY.');
  process.exit(1);
}

const memory = new ConversationMemory({
  maxMessages: config.maxHistory,
});

// تنظيف دوري للذاكرة كل 10 دقائق
const pruneInterval = setInterval(() => memory.prune(), 10 * 60 * 1000);
pruneInterval.unref?.();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel],
});

client.once(Events.ClientReady, (readyClient) => {
  console.log(`💖 تم تشغيل البوت بنجاح: ${readyClient.user.tag}`);
  console.log(`🤖 مزود الذكاء الاصطناعي: ${config.aiProvider} (${config.aiModel})`);

  readyClient.user.setPresence({
    activities: [
      {
        name: config.botStatus,
        type: ActivityType.Custom,
      },
    ],
    status: 'online',
  });
});

client.on(Events.MessageCreate, async (message) => {
  if (!client.user) return;

  const { shouldRespond, repliedMessage } = await shouldRespondToMessage(
    message,
    client.user.id,
    { allowDm: config.allowDm }
  );

  if (!shouldRespond) return;

  const userName = message.member?.displayName || message.author.displayName || message.author.username;
  const cleanedText = stripBotMention(message.content, client.user.id);

  // أمر بسيط لمسح ذاكرة المحادثة الحالية في الروم
  if (cleanedText === '!reset' || cleanedText === 'امسح الذاكرة') {
    memory.clear(message.channelId);
    await message.reply({
      content: 'تم يا قمر مسحت ذاكرة المحادثة وبدينا صفحة جديدة ✨🌸 خذ بوسة بداية جديدة 😘💋',
      allowedMentions: { repliedUser: true },
    });
    return;
  }

  let userPrompt = cleanedText || EMPTY_MENTION_PROMPT;

  if (repliedMessage?.content) {
    userPrompt = `[رداً على رسالتك السابقة: "${repliedMessage.content.slice(0, 400)}"]\n${userPrompt}`;
  }

  const formattedUserMessage = `${userName}: ${userPrompt}`;

  // إظهار مؤشر "يكتب..." أثناء انتظار رد الذكاء الاصطناعي
  let typingTimer;
  try {
    await message.channel.sendTyping();
    typingTimer = setInterval(() => {
      message.channel.sendTyping().catch(() => {});
    }, 8_000);

    const history = memory.getHistory(message.channelId);
    const messagesForAi = [...history, { role: 'user', content: formattedUserMessage }];

    const aiReply = await generateAiReply({
      config,
      messages: messagesForAi,
    });

    memory.append(message.channelId, 'user', formattedUserMessage);
    memory.append(message.channelId, 'assistant', aiReply);

    const chunks = splitDiscordMessage(aiReply);
    for (let i = 0; i < chunks.length; i += 1) {
      if (i === 0) {
        await message.reply({
          content: chunks[i],
          allowedMentions: { repliedUser: true },
        });
      } else {
        await message.channel.send(chunks[i]);
      }
    }
  } catch (error) {
    console.error('❌ خطأ أثناء توليد أو إرسال الرد:', error);
    await message
      .reply({
        content: ERROR_FALLBACK_REPLY,
        allowedMentions: { repliedUser: true },
      })
      .catch(() => {});
  } finally {
    if (typingTimer) clearInterval(typingTimer);
  }
});

// إيقاف نظيف للبوت عند إغلاق العملية
function shutdown(signal) {
  console.log(`\n👋 جاري إيقاف البوت (${signal})...`);
  clearInterval(pruneInterval);
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

client.login(config.discordToken).catch((error) => {
  console.error('❌ فشل تسجيل الدخول إلى ديسكورد. تأكد من صحة DISCORD_TOKEN وتفعيل Message Content Intent:');
  console.error(error?.message || error);
  process.exit(1);
});
