import type { NextFunction, Request, Response } from 'express';
import { z, type ZodSchema } from 'zod';

/** Allows only http:// and https:// URLs (blocks javascript:, data:, etc.) */
export function isSafeHttpUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const safeUrlSchema = z
  .string()
  .max(500)
  .refine((val) => isSafeHttpUrl(val), {
    message: 'Only http(s) URLs are allowed',
  });

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}
