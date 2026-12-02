# 💖 Ghaith AI — بوت ديسكورد ذكاء اصطناعي لطيف وكيوت

بوت ديسكورد يعمل بالذكاء الاصطناعي يرد عليك تلقائياً عندما **تمنشنه** أو **ترد على رسائله** (أو في الخاص)، بأسلوب لطيف وكيوت وحنون ويعطي بوسات 😘💋✨

## ✨ المميزات

- **الرد على المنشن والردود**: يرد بمجرد ما تمنشن البوت (`@Bot`) أو تسوي Reply على أي رسالة له (مع تجاهل `@everyone` و `@here`).
- **شخصية لطيفة وكيوت**: يتكلم بأسلوب دافئ وكيوت ويعطي بوسات وإيموجيات لطيفة، ويمكنك تعديل شخصيته من [`src/persona.js`](src/persona.js) أو متغير `BOT_SYSTEM_PROMPT`.
- **ذاكرة للمحادثة**: يتذكر آخر الرسائل في كل روم عشان تكون السوالف طبيعية ومترابطة (ويمكن مسح الذاكرة بكتابة `@Bot امسح الذاكرة` أو `@Bot !reset`).
- **يدعم عدة مزودين للذكاء الاصطناعي**:
  - **Google Gemini** (مجاني عبر Google AI Studio — الافتراضي)
  - **Groq** (مجاني وسريع جداً)
  - **OpenAI**
  - **OpenRouter** أو أي مزود متوافق مع OpenAI
- **تقسيم تلقائي للرسائل الطويلة**: يقسم الردود تلقائياً إذا تجاوزت حد ديسكورد (2000 حرف).

---

## ⚠️ تنبيه أمني مهم بخصوص التوكن

> **لا ترفع ملف `.env` أو توكن البوت الحقيقي إلى GitHub أبداً!**
> ديسكورد يفحص مستودعات GitHub العامة تلقائياً و**يعيد تعيين/يلغي التوكن فوراً** بمجرد اكتشافه في أي مستودع عام، كما أن أي شخص يرى التوكن يستطيع التحكم في بوتك.
> استخدم دائماً ملف `.env` محلياً (مضاف في `.gitignore`) أو **Environment Variables** في منصة الاستضافة.

---

## 🚀 خطوات التشغيل

### 1. المتطلبات
- **Node.js 20+** (يفضل Node.js 22)
- بوت ديسكورد من [Discord Developer Portal](https://discord.com/developers/applications)
- مفتاح AI API مجاني من [Google AI Studio](https://aistudio.google.com/apikey) (أو [Groq](https://console.groq.com/keys))

### 2. إعداد بوت الديسكورد
من داخل [Discord Developer Portal](https://discord.com/developers/applications):
1. ادخل على تطبيق البوت ← قسم **Bot**.
2. فعّل خيار **Message Content Intent** (ضروري جداً ليقرأ البوت محتوى الرسائل).
3. انسخ التوكن (وإذا سبق وشاركته في أي مكان، اضغط **Reset Token** لإنشاء توكن جديد آمن).
4. من قسم **OAuth2 → URL Generator**:
   - اختر الصلاحية: `bot`
   - اختر الأذونات: `View Channels` و `Send Messages` و `Read Message History`
   - افتح الرابط الناتج وأضف البوت لسيرفرك.

### 3. التثبيت والإعداد المحلي

```bash
git clone https://github.com/gayoty/Ghaith-Ai.git
cd Ghaith-Ai
npm install
cp .env.example .env
```

افتح ملف `.env` وضع التوكن ومفتاح الذكاء الاصطناعي:

```env
DISCORD_TOKEN=ضع_توكن_البوت_هنا
AI_PROVIDER=gemini
AI_API_KEY=ضع_مفتاح_جيمناي_هنا
```

### 4. تشغيل البوت

```bash
npm start
```

وللتشغيل في وضع التطوير (إعادة تشغيل تلقائية عند التعديل):

```bash
npm run dev
```

ولتشغيل الاختبارات:

```bash
npm test
```

---

## ☁️ الرفع على استضافة (Railway / Render / VPS)

1. اربط مستودع `gayoty/Ghaith-Ai` بمنصة الاستضافة (مثل [Railway](https://railway.app) أو [Render](https://render.com) كـ Background Worker).
2. أضف متغيرات البيئة (Environment Variables) في إعدادات الاستضافة:
   - `DISCORD_TOKEN`
   - `AI_PROVIDER` (مثلاً `gemini` أو `groq`)
   - `AI_API_KEY`
3. أمر البدء (Start Command): `npm start`.

---

## 📁 هيكل المشروع

```text
├── .env.example      # قالب متغيرات البيئة (آمن للرفع)
├── .gitignore        # يمنع رفع .env و node_modules
├── package.json      # الحزم والأوامر
├── src/
│   ├── index.js      # نقطة التشغيل الرئيسية واتصال ديسكورد
│   ├── ai.js         # الاتصال بمزودي الذكاء الاصطناعي
│   ├── config.js     # قراءة والتحقق من الإعدادات
│   ├── memory.js     # ذاكرة المحادثات لكل روم
│   ├── persona.js    # شخصية البوت اللطيفة والكيوت
│   └── utils.js      # دوال المنشن والرد وتقسيم الرسائل
└── tests/
    └── bot.test.js   # اختبارات الوحدة
```
