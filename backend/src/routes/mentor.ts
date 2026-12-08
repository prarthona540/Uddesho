import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const mentorLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'MENTOR_RATE_LIMITED', message: 'Daily mentor limit reached' } },
});

// Strict schema: never accepts PII (name, phone, address)
const mentorRequestSchema = z.object({
  stateSummary: z.object({
    stage: z.string().max(40).default('lost'),
    topBarrier: z.string().max(40).default('none'),
    nextStep: z.string().max(40).default('none'),
  }),
  message: z.string().trim().min(1).max(600),
  lang: z.enum(['bn', 'en']).default('bn'),
});

// SRS §3.5.1 — Mental-health / hopelessness / self-harm trigger phrases
const SAFETY_PATTERNS = [
  /suicide/i,
  /kill\s*myself/i,
  /end\s*my\s*life/i,
  /self[\s-]*harm/i,
  /want\s*to\s*die/i,
  /hopeless/i,
  /no\s*reason\s*to\s*live/i,
  /আত্মহত্যা/,
  /মরে\s*যেতে/,
  /বাঁচতে\s*চাই\s*না/,
  /নিজেকে\s*শেষ/,
  /কোনো\s*আশা\s*নেই/,
];

export const SAFETY_MESSAGE = {
  en: 'I am sorry you are going through this. What you feel matters, and you do not have to carry it alone. Please talk to someone you trust right now, such as a family member, a friend, a teacher or a health worker. If you are in immediate danger, contact your local emergency services. I will pause career coaching here.',
  bn: 'আপনি এই কঠিন সময়ের মধ্য দিয়ে যাচ্ছেন জেনে আমি দুঃখিত। আপনার অনুভূতির গুরুত্ব আছে, আর এটি একা বহন করতে হবে না। অনুগ্রহ করে এখনই বিশ্বস্ত কারও সাথে কথা বলুন, যেমন পরিবারের সদস্য, বন্ধু, শিক্ষক বা স্বাস্থ্যকর্মী। আপনি যদি তাৎক্ষণিক বিপদে থাকেন, তবে স্থানীয় জরুরি সেবার সাথে যোগাযোগ করুন। আমি এখানে ক্যারিয়ার পরামর্শ থামিয়ে রাখছি।',
};

export function isDistressMessage(text: string): boolean {
  return SAFETY_PATTERNS.some((re) => re.test(text));
}

export function buildRuleBasedReply(
  lang: 'bn' | 'en',
  topBarrier: string,
  stage: string
): { reply: string; chips: string[] } {
  if (lang === 'bn') {
    if (topBarrier === 'data') {
      return {
        reply:
          'ডেটা সীমিত হলে ওয়াই-ফাই বা ডিজিটাল সেন্টারে গিয়ে একসাথে কয়েকটি পাঠ সেভ করে নিন। আজ মাত্র ১৫ মিনিট অফলাইনে অনুশীলন করাই যথেষ্ট।',
        chips: ['আজ কী করব?', 'আমি আটকে আছি', 'সাক্ষাৎকার অনুশীলন'],
      };
    }
    if (topBarrier === 'device') {
      return {
        reply:
          'শুধু ফোন থাকলেও চিন্তা নেই—ফোন-উপযোগী প্রজেক্ট দিয়ে শুরু করুন এবং সপ্তাহে একদিন ইউনিয়ন ডিজিটাল সেন্টারে কম্পিউটারের কাজ করুন।',
        chips: ['আজ কী করব?', 'ফোন-উপযোগী কাজ', 'আমি আটকে আছি'],
      };
    }
    return {
      reply: `আপনার বর্তমান ধাপ "${stage}"। আজ ছোট একটি লক্ষ্য নিন: রোডম্যাপের পরের ধাপে ২০ মিনিট সময় দিন এবং একটি ছোট নোট লিখে রাখুন।`,
      chips: ['আজ কী করব?', 'আমি আটকে আছি', 'সাক্ষাৎকার অনুশীলন'],
    };
  }

  if (topBarrier === 'data') {
    return {
      reply:
        'When mobile data is tight, save a few lessons on Wi-Fi or at a Union Digital Centre and practice offline for 15 minutes today.',
      chips: ['What do I do today?', 'I am stuck', 'Interview practice'],
    };
  }
  if (topBarrier === 'device') {
    return {
      reply:
        'You can start with phone-friendly tasks today and batch computer-only steps for one weekly UDC visit.',
      chips: ['What do I do today?', 'Phone-friendly tasks', 'I am stuck'],
    };
  }
  return {
    reply: `You are currently in the "${stage}" stage. Pick one small 20-minute step on your roadmap today and jot down a short proof note.`,
    chips: ['What do I do today?', 'I am stuck', 'Interview practice'],
  };
}

router.post('/', mentorLimiter, validateBody(mentorRequestSchema), async (req, res) => {
  const { stateSummary, message, lang } = req.body as z.infer<typeof mentorRequestSchema>;

  // 1. Mandatory mental-health protocol check (no coaching in this reply)
  if (isDistressMessage(message)) {
    res.json({
      reply: SAFETY_MESSAGE[lang],
      chips: [],
      source: 'safety_protocol',
      isAI: false,
    });
    return;
  }

  const geminiUrl = process.env.GEMINI_API_URL || '';
  const geminiKey = process.env.GEMINI_API_KEY || '';

  // 2. If Gemini is unconfigured, return deterministic rule-based reply
  if (!geminiUrl || !geminiKey) {
    const fallback = buildRuleBasedReply(lang, stateSummary.topBarrier, stateSummary.stage);
    res.json({ ...fallback, source: 'rule_based', isAI: false });
    return;
  }

  // 3. Call Gemini server-side with 8s timeout + strict guardrails + rule-based fallback
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const systemInstruction =
      'You are Career Poth mentor for Bangladeshi youth (15-29). Reply concisely in ' +
      (lang === 'bn' ? 'simple Bangla' : 'simple English') +
      '. Never promise a job or income. Never give medical, legal, or financial advice. Give one practical next step.';

    const urlWithKey = geminiUrl.includes('?')
      ? `${geminiUrl}&key=${encodeURIComponent(geminiKey)}`
      : `${geminiUrl}?key=${encodeURIComponent(geminiKey)}`;

    const response = await fetch(urlWithKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${systemInstruction}\nContext: stage=${stateSummary.stage}, topBarrier=${stateSummary.topBarrier}, nextStep=${stateSummary.nextStep}\nUser message: ${message}`,
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const json = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const aiText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!aiText) {
      throw new Error('Empty Gemini response');
    }

    const fallback = buildRuleBasedReply(lang, stateSummary.topBarrier, stateSummary.stage);
    res.json({
      reply: aiText,
      chips: fallback.chips,
      source: 'gemini_ai',
      isAI: true,
    });
  } catch {
    const fallback = buildRuleBasedReply(lang, stateSummary.topBarrier, stateSummary.stage);
    res.json({ ...fallback, source: 'rule_based_fallback', isAI: false });
  } finally {
    clearTimeout(timeout);
  }
});

export default router;
