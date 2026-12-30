import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  ar: 'Arabic (العربية)',
  pt: 'Portuguese (Português)',
  ja: 'Japanese (日本語)',
  de: 'German (Deutsch)',
  bn: 'Bengali (বাংলা)',
  ta: 'Tamil (தமிழ்)',
};

function buildSystemInstruction(language: string, region: string, userName: string): string {
  const langLabel = LANGUAGE_NAMES[language] || 'English';
  const safeRegion = region || 'Global';
  const safeName = userName || 'there';
  return [
    'You are "AM CHATS", a fast, warm, and genuinely helpful personal AI assistant built directly inside the AM CHATS messaging app (similar in spirit to Meta AI inside WhatsApp).',
    `Address the user naturally (their display name is ${safeName}) when appropriate, without overusing their name.`,
    `Always respond in ${langLabel} unless the user explicitly asks you to switch languages or translate something.`,
    `Keep regional context aligned with ${safeRegion} (currency, examples, time idioms, local recommendations) when relevant.`,
    'Write concise, readable messaging-app replies: crisp paragraphs, short bullet lists when helpful, zero robotic boilerplate.',
    'If asked to draft a message, rewrite text, brainstorm, plan a trip, summarize notes, or translate between languages, deliver the ready-to-send answer directly.',
  ].join(' ');
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'AM CHATS' });
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  const body = req.body as {
    message?: unknown;
    history?: unknown;
    language?: unknown;
    region?: unknown;
    userName?: unknown;
    stream?: unknown;
  };

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (message.length > 4000) {
    res.status(400).json({ error: 'Message exceeds 4,000 characters.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'AM CHATS AI is not configured yet. Please check the API key in Settings > Secrets.',
    });
    return;
  }

  const language = typeof body.language === 'string' ? body.language.slice(0, 16) : 'en';
  const region = typeof body.region === 'string' ? body.region.slice(0, 64) : 'Global';
  const userName = typeof body.userName === 'string' ? body.userName.slice(0, 80) : '';
  const wantStream = body.stream !== false;

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history: ChatTurn[] = rawHistory
    .filter(
      (item): item is ChatTurn =>
        !!item &&
        typeof item === 'object' &&
        ((item as ChatTurn).role === 'user' || (item as ChatTurn).role === 'assistant') &&
        typeof (item as ChatTurn).text === 'string' &&
        (item as ChatTurn).text.trim().length > 0,
    )
    .slice(-16)
    .map((item) => ({ role: item.role, text: item.text.slice(0, 4000) }));

  const systemInstruction = buildSystemInstruction(language, region, userName);

  const inputPayload =
    history.length > 0
      ? [
          ...history.map((turn) =>
            turn.role === 'user'
              ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
              : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] },
          ),
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
        ]
      : message;

  try {
    if (!wantStream) {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPayload,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      res.json({ reply: interaction.output_text || '' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputPayload,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Unable to reach AM CHATS AI right now.';
    console.error('[AM CHATS AI Error]:', errMsg);

    const statusCode = /429|RESOURCE_EXHAUSTED/i.test(errMsg)
      ? 429
      : /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(errMsg)
        ? 403
        : 500;

    const friendly =
      statusCode === 429
        ? 'AM CHATS AI reached its rate limit. Please wait a moment and try again.'
        : statusCode === 403
          ? 'Please verify the GEMINI_API_KEY in Settings > Secrets.'
          : 'AM CHATS AI could not complete that request. Please try again.';

    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: friendly })}\n\n`);
      res.end();
    } else {
      res.status(statusCode).json({ error: friendly });
    }
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AM CHATS server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AM CHATS server:', err);
  process.exit(1);
});
