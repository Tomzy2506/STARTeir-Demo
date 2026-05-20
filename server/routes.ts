import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import session from "express-session";
import MemoryStore from "memorystore";
import multer from "multer";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

const uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, unique + path.extname(file.originalname));
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

const SessionStore = MemoryStore(session);

// Simple in-memory rate limiter for auth routes
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count++;
  return true;
}
function resetRateLimit(ip: string) { loginAttempts.delete(ip); }

// Password complexity schema (shared)
export const passwordComplexitySchema = z.string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "At least one uppercase letter")
  .regex(/[a-z]/, "At least one lowercase letter")
  .regex(/[0-9]/, "At least one number")
  .regex(/[^A-Za-z0-9]/, "At least one special character");

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.use(
    session({
      store: new SessionStore({ checkPeriod: 86400000 }),
      secret: process.env.SESSION_SECRET || "starteir-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: { secure: false },
    })
  );

  // Passport setup
  app.use(passport.initialize());
  app.use(passport.session());

  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user || false);
    } catch (err) {
      done(err);
    }
  });

  // Google OAuth strategy (only if credentials are configured)
  const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
  const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
  // Auto-detect callback URL: prefer explicit env var, then use Replit domain, then localhost
  const replitDomain = process.env.REPLIT_DOMAINS?.split(",")[0];
  const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL
    || (replitDomain ? `https://${replitDomain}/api/auth/google/callback` : "http://localhost:5000/api/auth/google/callback");
  const googleEnabled = !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);

  if (googleEnabled) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: GOOGLE_CLIENT_ID!,
          clientSecret: GOOGLE_CLIENT_SECRET!,
          callbackURL: GOOGLE_CALLBACK_URL,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            // Check if user exists with this Google ID
            let user = await storage.getUserByGoogleId(profile.id);
            if (user) return done(null, user);

            // Check by email
            const email = profile.emails?.[0]?.value;
            if (email) {
              user = await storage.getUserByEmail(email);
              if (user) {
                await storage.updateUser(user.id, { ...(user as any), googleId: profile.id });
                return done(null, user);
              }
            }

            // Create new user
            const username = (profile.displayName || email || `user${Date.now()}`)
              .toLowerCase().replace(/\s+/g, "").slice(0, 20);
            const uniqueUsername = await ensureUniqueUsername(username);
            const newUser = await storage.createUser({
              username: uniqueUsername,
              password: "", // No password for SSO users
              email: email || undefined,
              googleId: profile.id,
            });
            return done(null, newUser);
          } catch (err) {
            return done(err as Error);
          }
        }
      )
    );
  }

  async function ensureUniqueUsername(base: string): Promise<string> {
    let candidate = base;
    let i = 1;
    while (await storage.getUserByUsername(candidate)) {
      candidate = `${base}${i++}`;
    }
    return candidate;
  }

  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.session.userId) return res.status(401).json({ message: "Unauthorized" });
    next();
  };

  const requireAdmin = async (req: any, res: any, next: any) => {
    if (!req.session.userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.isAdmin) return res.status(403).json({ message: "Forbidden" });
    next();
  };

  // Auth Routes
  app.post(api.auth.signup.path, async (req, res) => {
    try {
      const { username, password, email } = req.body;

      // Validate password complexity
      const pwResult = passwordComplexitySchema.safeParse(password);
      if (!pwResult.success) {
        return res.status(400).json({ message: pwResult.error.errors[0].message });
      }

      if (!username || username.length < 3) {
        return res.status(400).json({ message: "Username must be at least 3 characters" });
      }

      const existing = await storage.getUserByUsername(username);
      if (existing) return res.status(400).json({ message: "Username already taken" });

      if (email) {
        const emailExists = await storage.getUserByEmail(email);
        if (emailExists) return res.status(400).json({ message: "Email already in use" });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const user = await storage.createUser({ username, password: hashedPassword, email });
      req.session.userId = user.id;
      const { password: _, ...safeUser } = user as any;
      res.status(201).json(safeUser);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: "Server error" });
    }
  });

  app.post(api.auth.login.path, async (req, res) => {
    const ip = req.ip || "unknown";
    if (!checkRateLimit(ip)) {
      return res.status(429).json({ message: "Too many login attempts. Please wait 15 minutes." });
    }
    try {
      const { username, password } = req.body;
      const user = await storage.getUserByUsername(username);
      if (!user) return res.status(401).json({ message: "Invalid username or password" });

      // Support both hashed and legacy plain-text passwords (for the seeded admin)
      let valid = false;
      if (user.password.startsWith("$2")) {
        valid = await bcrypt.compare(password, user.password);
      } else {
        // Plain-text (legacy/seed) — upgrade to hash on successful login
        valid = user.password === password;
        if (valid) {
          const hashed = await bcrypt.hash(password, 12);
          await storage.updateUser(user.id, { ...(user as any), password: hashed });
        }
      }

      if (!valid) return res.status(401).json({ message: "Invalid username or password" });
      resetRateLimit(ip);
      req.session.userId = user.id;
      const { password: _, ...safeUser } = user as any;
      res.json(safeUser);
    } catch (err) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.post(api.auth.logout.path, (req, res) => {
    req.session.destroy(() => res.json({ message: "Logged out" }));
  });

  app.get(api.auth.me.path, async (req, res) => {
    if (!req.session.userId) return res.json(null);
    const user = await storage.getUser(req.session.userId);
    if (!user) return res.json(null);
    const { password: _, ...safeUser } = user as any;
    res.json(safeUser);
  });

  // Google OAuth routes
  app.get("/api/auth/google/status", (_req, res) => {
    res.json({ enabled: googleEnabled });
  });

  app.get(
    "/api/auth/google",
    (req, res, next) => {
      if (!googleEnabled) return res.status(501).json({ message: "Google Sign-In is not configured" });
      next();
    },
    passport.authenticate("google", { scope: ["profile", "email"] })
  );

  app.get(
    "/api/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/login?error=google" }),
    (req: any, res) => {
      if (req.user) req.session.userId = req.user.id;
      res.redirect("/");
    }
  );

  // Campaign Routes
  app.get(api.campaigns.list.path, async (req, res) => {
    const category = req.query.category as string | undefined;
    const creatorId = req.query.creatorId ? Number(req.query.creatorId) : undefined;
    if (creatorId) {
      const campaigns = await storage.getCampaigns({ category, creatorId });
      return res.json(campaigns);
    }
    const campaigns = await storage.getCampaigns({ category, status: "approved" });
    res.json(campaigns);
  });

  app.get(api.campaigns.get.path, async (req, res) => {
    const campaign = await storage.getCampaign(Number(req.params.id));
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    res.json(campaign);
  });

  app.post(api.campaigns.create.path, requireAuth, async (req, res) => {
    try {
      const input = api.campaigns.create.input.parse(req.body);
      const campaign = await storage.createCampaign({ ...input, creatorId: req.session.userId });
      res.status(201).json(campaign);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
    }
  });

  // Serve uploaded images
  const express = await import("express");
  app.use("/uploads", express.default.static(uploadsDir));

  app.post("/api/upload", requireAuth, upload.single("image"), (req: any, res: any) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    res.json({ url: `/uploads/${req.file.filename}` });
  });

  // Admin — get all campaigns
  app.get("/api/admin/campaigns", requireAdmin, async (req, res) => {
    const status = req.query.status as string | undefined;
    const campaigns = await storage.getCampaigns({ status });
    res.json(campaigns);
  });

  // Admin — approve or reject
  app.patch("/api/admin/campaigns/:id/status", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!["approved", "rejected", "pending"].includes(status))
      return res.status(400).json({ message: "Invalid status" });
    const campaign = await storage.setCampaignStatus(id, status);
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    res.json(campaign);
  });

  // Admin — edit
  app.patch("/api/admin/campaigns/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const campaign = await storage.getCampaign(id);
      if (!campaign) return res.status(404).json({ message: "Campaign not found" });
      const updated = await storage.updateCampaign(id, req.body);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  // Admin — delete
  app.delete("/api/admin/campaigns/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    await storage.deleteCampaign(id);
    res.json({ message: "Deleted" });
  });

  // Tiers
  app.get(api.tiers.list.path, async (req, res) => {
    const tiers = await storage.getTiers(Number(req.params.id));
    res.json(tiers);
  });

  // Backings
  app.post(api.backings.create.path, requireAuth, async (req, res) => {
    try {
      const input = api.backings.create.input.parse(req.body);
      const campaign = await storage.getCampaign(input.campaignId);
      if (!campaign || campaign.status !== "approved")
        return res.status(400).json({ message: "Campaign is not available for backing" });
      const backing = await storage.createBacking({ ...input, userId: req.session.userId });
      res.status(201).json(backing);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
    }
  });

  app.get(api.backings.list.path, requireAuth, async (req, res) => {
    const backings = await storage.getBackingsByUser(req.session.userId);
    res.json(backings);
  });

  await seedDatabase();
  return httpServer;
}

async function seedDatabase() {
  const existingAdmin = await storage.getUserByUsername("admin");
  if (!existingAdmin) {
    // Hash the seed admin password
    const hashed = await bcrypt.hash("STARTeir2025!", 12);
    await storage.createUser({
      username: "admin",
      password: hashed,
      isAdmin: true,
    });
    console.log("Admin account created (username: admin)");
  }
}
