import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';
import {
  isAssistantToolName,
  type AssistantErrorResponse,
  type AssistantFileMeta,
  type AssistantResponse,
} from '../src/types/assistant.js';

const GEMINI_MODEL = 'gemini-3.5-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const MAX_MESSAGE_LENGTH = 2000;
const MAX_FILES_COUNT = 50;

function createRateLimiter(): Ratelimit | null {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken || !redisUrl.startsWith('http')) {
    return null;
  }

  try {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    return new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, '1 m'),
    });
  } catch (err) {
    console.warn('Upstash rate limiter initialization failed:', err);
    return null;
  }
}

const ratelimit = createRateLimiter();
const localRequests = new Map<string, number[]>();

// Local development only. Deployed instances must share counters.
function localLimit(ip: string) {
  const now = Date.now();
  const times = (localRequests.get(ip) ?? []).filter(t => t > now - 60_000);
  const success = times.length < 5;
  if (success) times.push(now);
  if (localRequests.size >= 1000 && !localRequests.has(ip)) {
    for (const [key, values] of localRequests) {
      if (values[values.length - 1] <= now - 60_000) localRequests.delete(key);
    }
    if (localRequests.size >= 1000) return { success: false, reset: now + 60_000 };
  }
  localRequests.set(ip, times);
  return { success, reset: times[0] + 60_000 };
}

export function extractClientIp(req: Pick<VercelRequest, 'headers' | 'socket'>): string {
  const rawForwarded = req.headers?.['x-forwarded-for'];
  const headerString = Array.isArray(rawForwarded)
    ? rawForwarded.join(',')
    : typeof rawForwarded === 'string'
      ? rawForwarded
      : '';

  if (headerString) {
    const firstIp = headerString
      .split(',')
      .map((part) => part.trim())
      .find((part) => part.length > 0);
    if (firstIp) return firstIp;
  }

  const socketIp = req.socket?.remoteAddress?.trim();
  return socketIp || '127.0.0.1';
}

function sanitizeFilesMeta(rawFiles: unknown): AssistantFileMeta[] | null {
  if (rawFiles === undefined) return [];
  if (!Array.isArray(rawFiles) || rawFiles.length > MAX_FILES_COUNT) {
    return null;
  }

  const normalized: AssistantFileMeta[] = [];
  for (const item of rawFiles) {
    if (!item || typeof item !== 'object') return null;
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.name !== 'string' ||
      typeof candidate.size !== 'number' ||
      !Number.isFinite(candidate.size) ||
      candidate.size < 0 ||
      typeof candidate.type !== 'string'
    ) {
      return null;
    }

    normalized.push({
      name: `File ${normalized.length + 1}`,
      size: candidate.size,
      type: candidate.type.slice(0, 128),
      width:
        typeof candidate.width === 'number' && Number.isFinite(candidate.width)
          ? candidate.width
          : undefined,
      height:
        typeof candidate.height === 'number' && Number.isFinite(candidate.height)
          ? candidate.height
          : undefined,
      pageCount:
        typeof candidate.pageCount === 'number' && Number.isFinite(candidate.pageCount)
          ? candidate.pageCount
          : undefined,
    });
  }

  return normalized;
}

function buildFileContextNote(files: AssistantFileMeta[]): string {
  if (files.length === 0) {
    return 'Mounted files: none.';
  }

  const summary = files
    .map((file, idx) => {
      const details: string[] = [
        file.type || 'unknown MIME',
        `${file.size} bytes`,
      ];
      if (file.width && file.height) details.push(`${file.width}x${file.height}px`);
      if (file.pageCount) details.push(`${file.pageCount} pages`);
      return `${idx + 1}. "${file.name}" (${details.join(', ')})`;
    })
    .join('; ');

  return `Mounted files (${files.length}): ${summary}.`;
}

const SYSTEM_INSTRUCTION = {
  parts: [
    {
      text: [
        'You are the PerfectByte Intent Router for client-side browser WASM & PDF tools.',
        'Select the single most accurate function tool from the mounted files context and user command:',
        '- Use compress_pdf_to_target when the primary file is a PDF and the user wants a smaller size or target KB/MB.',
        '- Use image_workflow instead of individual tools when the user combines exact pixel width and height with a KB/MB limit for one JPEG or WebP image. Use crop for a full frame, fit for padding, and stretch only when explicitly requested. The user reviews settings locally before processing.',
        '- Use compress_to_target when the user mounts an image and asks for a target size, KB/MB ceiling, or a portal limit such as photo/sign, government portal, ID/scanned doc, university PDF, resume/LinkedIn, or email-safe (default outputFormat to "jpeg" if they mention government, SSC, UPSC, exam, passport, signature, or JPG).',
        '- Use bulk_compress when multiple image files are mounted without a single-file exact KB target.',
        '- Use convert_format when the user asks to change format to WebP, JPEG/JPG, or PNG.',
        '- Use resize_image when the user specifies pixel dimensions (width, height, 1080x1080, social preset) to resize an image.',
        '- Use remove_blank_pages when the user wants blank or empty pages cleaned from a PDF.',
        'If the prompt is conversational or outside these capabilities, reply concisely in plain text without calling a tool.',
      ].join('\n'),
    },
  ],
};

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'image_workflow',
        description: 'Prepare a reviewable plan to frame, resize and compress one image. Use decimal KB.',
        parameters: {
          type: 'object',
          properties: {
            width: { type: 'integer' }, height: { type: 'integer' },
            targetKB: { type: 'integer' },
            mode: { type: 'string', enum: ['crop', 'fit', 'stretch'] },
            outputFormat: { type: 'string', enum: ['jpeg', 'webp'] },
          },
          required: ['width', 'height', 'targetKB', 'mode', 'outputFormat'],
        },
      },
      {
        name: 'compress_to_target',
        description:
          'Compress a single image to fit under a strict target file size in kilobytes (decimal KB = 1000 bytes).',
        parameters: {
          type: 'object',
          properties: {
            targetKB: {
              type: 'number',
              description:
                'Target file size ceiling in kilobytes (e.g. 50 for 50KB, 1000 for 1MB).',
            },
            outputFormat: {
              type: 'string',
              enum: ['webp', 'jpeg'],
              description:
                'Optional output format. Use "jpeg" for exam/government/passport portals or when JPG is requested; otherwise "webp".',
            },
          },
          required: ['targetKB'],
        },
      },
      {
        name: 'compress_pdf_to_target',
        description:
          'Compress an uploaded PDF document via iterative local convergence to fit under a target size in kilobytes.',
        parameters: {
          type: 'object',
          properties: {
            targetKB: {
              type: 'number',
              description: 'Target PDF file size ceiling in kilobytes.',
            },
          },
          required: ['targetKB'],
        },
      },
      {
        name: 'bulk_compress',
        description:
          'Batch-compress all mounted images concurrently using local WebAssembly codecs.',
        parameters: {
          type: 'object',
          properties: {
            targetFormat: {
              type: 'string',
              enum: ['auto', 'webp', 'jpeg', 'png'],
              description: 'Target format for batch output. Defaults to "auto".',
            },
            optProfile: {
              type: 'string',
              enum: ['max_savings', 'visually_lossless'],
              description: 'Compression profile. Defaults to "max_savings".',
            },
          },
        },
      },
      {
        name: 'convert_format',
        description:
          'Transcode an image directly into WebP, JPEG, or PNG format using local WebAssembly codecs.',
        parameters: {
          type: 'object',
          properties: {
            targetFormat: {
              type: 'string',
              enum: ['webp', 'jpeg', 'png'],
              description: 'Target image format.',
            },
          },
          required: ['targetFormat'],
        },
      },
      {
        name: 'resize_image',
        description:
          'Resize an image to exact pixel dimensions width and/or height.',
        parameters: {
          type: 'object',
          properties: {
            width: {
              type: 'number',
              description: 'Target width in pixels.',
            },
            height: {
              type: 'number',
              description: 'Target height in pixels.',
            },
            maintainAspect: {
              type: 'boolean',
              description:
                'Whether to preserve the original aspect ratio when computing omitted dimension. Defaults to true if only width or height is given.',
            },
          },
        },
      },
      {
        name: 'remove_blank_pages',
        description:
          'Scan an uploaded PDF document and remove blank or empty pages.',
        parameters: {
          type: 'object',
          properties: {},
        },
      },
    ],
  },
];

interface GeminiCandidatePart {
  text?: string;
  functionCall?: { name?: string; args?: Record<string, unknown> };
}

interface GeminiApiResponse {
  candidates?: Array<{ content?: { parts?: GeminiCandidatePart[] } }>;
}

function sendError(
  res: VercelResponse,
  status: number,
  payload: AssistantErrorResponse
) {
  return res.status(status).json(payload);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return sendError(res, 405, {
      error: 'Method not allowed',
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  // Validate before charging a request against the rate limit.
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawMessage = body.message;
  if (typeof rawMessage !== 'string' || rawMessage.trim().length === 0) {
    return sendError(res, 400, {
      error: 'A non-empty command message is required.',
      code: 'INVALID_REQUEST',
    });
  }

  const message = rawMessage.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return sendError(res, 400, {
      error: `Command message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`,
      code: 'MESSAGE_TOO_LONG',
    });
  }

  const files = sanitizeFilesMeta(body.files);
  if (files === null) {
    return sendError(res, 400, {
      error: 'Invalid files metadata payload.',
      code: 'INVALID_FILES',
    });
  }

  // 3. Gemini API execution
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return sendError(res, 503, {
      error: 'The server is missing the Gemini API key.',
      code: 'CONFIG_ERROR',
    });
  }

  const deployed = process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview'
    || process.env.NODE_ENV === 'production';
  const unavailable = () => sendError(res, 503, {
    code: 'CONFIG_ERROR', error: 'AI planning is temporarily unavailable. The local tools still work.',
  });
  if (!ratelimit && deployed) return unavailable();
  const ip = extractClientIp(req);
  try {
    const result = ratelimit ? await ratelimit.limit(ip) : localLimit(ip);
    if ('reason' in result && result.reason === 'timeout') return unavailable();
    if (!result.success) {
      const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return sendError(res, 429, { code: 'RATE_LIMITED', retryAfter,
        error: 'Please wait a moment before sending another request.' });
    }
  } catch {
    return unavailable();
  }

  const contextNote = buildFileContextNote(files);

  try {
    const geminiResponse = await fetch(GEMINI_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(20_000),
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: SYSTEM_INSTRUCTION,
        contents: [
          {
            role: 'user',
            parts: [{ text: `${contextNote}\n\nUser command: ${message}` }],
          },
        ],
        tools: TOOLS,
      }),
    });

    if (!geminiResponse.ok) {
      console.error('Gemini API error:', geminiResponse.status);
      return sendError(res, 502, {
        error: 'The AI service returned an error. Please try again in a moment.',
        code: 'UPSTREAM_ERROR',
      });
    }

    const data = (await geminiResponse.json()) as GeminiApiResponse;
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    const functionCallPart = parts.find((part) => part.functionCall);
    const textPart = parts.find((part) => typeof part.text === 'string');

    if (
      functionCallPart?.functionCall &&
      isAssistantToolName(functionCallPart.functionCall.name)
    ) {
      const payload: AssistantResponse = {
        type: 'function_call',
        tool: functionCallPart.functionCall.name,
        args: functionCallPart.functionCall.args ?? {},
        ...(textPart?.text ? { text: textPart.text } : {}),
      };
      return res.status(200).json(payload);
    }

    const payload: AssistantResponse = {
      type: 'text',
      text: textPart?.text ?? "I'm not sure how to help with that yet.",
    };
    return res.status(200).json(payload);
  } catch (error) {
    console.error('Assistant handler error:', error);
    return sendError(res, 502, {
      error: 'Something went wrong communicating with the AI service.',
      code: 'UPSTREAM_EXCEPTION',
    });
  }
}
