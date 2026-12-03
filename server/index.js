import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { analyzeBattle } from './battle.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT) || 3001;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const client = apiKey ? new GoogleGenAI({ apiKey }) : null;

app.disable('x-powered-by');
app.set('trust proxy', 1);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 2, fields: 2 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
    }
    callback(null, true);
  },
});

const battleLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Слишком много боёв подряд. Попробуйте снова через 10 минут.' },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(client) });
});

app.post(
  '/api/battle',
  battleLimiter,
  (req, res, next) => {
    if (!client) {
      return res.status(503).json({
        error: 'ИИ ещё не подключён. Добавьте бесплатный GEMINI_API_KEY в файл .env и перезапустите сервер.',
      });
    }
    next();
  },
  upload.fields([
    { name: 'leftImage', maxCount: 1 },
    { name: 'rightImage', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const leftFile = req.files?.leftImage?.[0];
      const rightFile = req.files?.rightImage?.[0];

      if (!leftFile || !rightFile) {
        return res.status(400).json({ error: 'Загрузите изображения обоих бойцов.' });
      }

      const result = await analyzeBattle({
        client,
        model,
        leftFile,
        rightFile,
        leftName: String(req.body.leftName || '').trim().slice(0, 100),
        rightName: String(req.body.rightName || '').trim().slice(0, 100),
      });

      if (!result.left.identified || !result.right.identified) {
        const side = !result.left.identified && !result.right.identified
          ? 'обоих персонажей'
          : !result.left.identified ? 'левого персонажа' : 'правого персонажа';
        return res.status(422).json({
          error: `Не удалось надёжно распознать ${side}. Используйте более чёткие изображения или впишите имена вручную.`,
        });
      }

      if (result.sources.length < 2) {
        return res.status(502).json({
          error: 'Не удалось получить достаточно проверяемых источников. Повторите анализ.',
        });
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API-маршрут не найден.' });
});

const distPath = path.join(__dirname, '..', 'dist');
if (existsSync(distPath)) {
  app.use(express.static(distPath, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Каждое изображение должно быть меньше 6 МБ.'
      : 'Допустимы только два файла JPG, PNG или WEBP.';
    return res.status(400).json({ error: message });
  }

  console.error('Battle analysis failed:', error?.message || error);

  const status = Number(error?.status);
  if (status === 401 || status === 403 || /API key not valid/i.test(error?.message || '')) {
    return res.status(502).json({ error: 'Gemini отклонил API-ключ. Проверьте ключ и настройки проекта.' });
  }
  if (status === 404) {
    return res.status(502).json({
      error: `Модель ${model} недоступна для этого проекта. Проверьте название модели и её доступность в AI Studio.`,
    });
  }
  if (status === 429) {
    return res.status(429).json({
      error: 'Бесплатный лимит Gemini временно исчерпан. Подождите и повторите анализ; дневная квота обновляется в полночь по тихоокеанскому времени.',
    });
  }
  if (error?.code === 'SEARCH_UNAVAILABLE') {
    return res.status(503).json({ error: 'Бесплатный поиск временно недоступен. Подождите немного и повторите анализ.' });
  }
  if (error?.code === 'SEARCH_NOT_USED') {
    return res.status(502).json({ error: 'Поиск не вернул источники. Повторите анализ, чтобы получить ответ только по фактам.' });
  }
  if (error?.code === 'ETIMEDOUT' || error?.name === 'AbortError' || error?.name === 'APIConnectionTimeoutError') {
    return res.status(504).json({ error: 'Поиск занял слишком много времени. Повторите попытку.' });
  }

  res.status(502).json({
    error: 'Не удалось завершить анализ. Проверьте подключение к ИИ и повторите попытку.',
  });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`CLASH//CANON server: http://localhost:${port}`);
  console.log(client ? `AI model: ${model}` : 'AI is not configured (GEMINI_API_KEY is missing).');
});
