import { z } from 'zod';
import { insertCampaignSchema, insertTierSchema, insertBackingSchema, campaigns, tiers, backings, users } from './schema';

export type { InsertCampaign, InsertTier, InsertBacking } from './schema';

export type InsertUser = {
  email: string;
  password: string;
  username?: string;
  googleId?: string;
};

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
  unauthorized: z.object({ message: z.string() }),
};

export const api = {
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/login',
      input: z.object({
        email: z.string().optional(),
        username: z.string().optional(),
        password: z.string(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
    signup: {
      method: 'POST' as const,
      path: '/api/signup',
      input: z.object({ email: z.string().email(), password: z.string(), username: z.string().optional() }),
      responses: {
        201: z.custom<typeof users.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    logout: {
      method: 'POST' as const,
      path: '/api/logout',
      responses: { 200: z.object({ message: z.string() }) },
    },
    me: {
      method: 'GET' as const,
      path: '/api/user',
      responses: {
        200: z.custom<typeof users.$inferSelect | null>(),
      },
    },
  },
  campaigns: {
    list: {
      method: 'GET' as const,
      path: '/api/campaigns',
      input: z.object({
        category: z.string().optional(),
        creatorId: z.coerce.number().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof campaigns.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/campaigns/:id',
      responses: {
        200: z.custom<typeof campaigns.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/campaigns',
      input: insertCampaignSchema,
      responses: {
        201: z.custom<typeof campaigns.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  tiers: {
    list: {
      method: 'GET' as const,
      path: '/api/campaigns/:id/tiers',
      responses: {
        200: z.array(z.custom<typeof tiers.$inferSelect>()),
      },
    },
  },
  backings: {
    create: {
      method: 'POST' as const,
      path: '/api/backings',
      input: insertBackingSchema,
      responses: {
        201: z.custom<typeof backings.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
    list: {
      method: 'GET' as const,
      path: '/api/backings',
      responses: {
        200: z.array(z.custom<typeof backings.$inferSelect>()),
      },
    },
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
