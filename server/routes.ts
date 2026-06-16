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
import {
  sendWelcomeEmail,
  sendAdminCampaignNotification,
  sendCampaignApprovedEmail,
  sendCampaignRejectedEmail,
  sendFollowerConfirmationEmail,
} from "./email";

const uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

const SessionStore = MemoryStore(session);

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

export const passwordComplexitySchema = z.string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "At least one uppercase letter")
  .regex(/[a-z]/, "At least one lowercase letter")
  .regex(/[0-9]/, "At least one number")
  .regex(/[^A-Za-z0-9]/, "At least one special character");

function safeUser(user: any) {
  const { password: _, ...safe } = user;
  return safe;
}

// Detect if a major field changed that requires re-review
function hasMajorChange(existing: any, updates: any): boolean {
  if (updates.goalAmount !== undefined && updates.goalAmount !== existing.goalAmount) return true;
  if (updates.refundPolicy !== undefined && updates.refundPolicy !== existing.refundPolicy) return true;
  if (updates.deliveryDate !== undefined && updates.deliveryDate !== existing.deliveryDate) return true;
  if (updates.rewards !== undefined) {
    const oldLinks = ((existing.rewards ?? []) as any[]).map((r: any) => r.stripeLink).join(",");
    const newLinks = ((updates.rewards ?? []) as any[]).map((r: any) => r.stripeLink).join(",");
    if (oldLinks !== newLinks) return true;
  }
  return false;
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  app.use(
    session({
      store: new SessionStore({ checkPeriod: 86400000 }),
      secret: process.env.SESSION_SECRET || "starteir-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: { secure: false },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user || false);
    } catch (err) { done(err); }
  });

  // Google OAuth
  const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
  const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
  const allReplitDomains = (process.env.REPLIT_DOMAINS || "").split(",").filter(Boolean);
  const primaryDomain = allReplitDomains[0];
  const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL
    || (primaryDomain ? `https://${primaryDomain}/api/auth/google/callback` : "http://localhost:5000/api/auth/google/callback");
  const googleEnabled = !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
  console.log(`[OAuth] Google enabled: ${googleEnabled}, callback URL: ${GOOGLE_CALLBACK_URL}`);

  if (googleEnabled) {
    passport.use(new GoogleStrategy(
      { clientID: GOOGLE_CLIENT_ID!, clientSecret: GOOGLE_CLIENT_SECRET!, callbackURL: GOOGLE_CALLBACK_URL },
      async (_access, _refresh, profile, done) => {
        try {
          let user = await storage.getUserByGoogleId(profile.id);
          if (user) return done(null, user);
          const email = profile.emails?.[0]?.value;
          if (email) {
            user = await storage.getUserByEmail(email);
            if (user) {
              await storage.updateUser(user.id, { googleId: profile.id } as any);
              return done(null, user);
            }
          }
          const base = (profile.displayName || email || `user${Date.now()}`).toLowerCase().replace(/\s+/g, "").slice(0, 20);
          let username = base, i = 1;
          while (await storage.getUserByUsername(username)) username = `${base}${i++}`;
          const newUser = await storage.createUser({ username, password: "", email, googleId: profile.id } as any);
          if (email) sendWelcomeEmail(email, username).catch(() => {});
          return done(null, newUser);
        } catch (err) { return done(err as Error); }
      }
    ));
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

  // ── Auth Routes ──────────────────────────────────────────────────────────

  app.post(api.auth.signup.path, async (req, res) => {
    try {
      const { email, password, username: rawUsername } = req.body;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return res.status(400).json({ message: "A valid email address is required" });

      const pwResult = passwordComplexitySchema.safeParse(password);
      if (!pwResult.success) return res.status(400).json({ message: pwResult.error.errors[0].message });

      const emailExists = await storage.getUserByEmail(email);
      if (emailExists) return res.status(400).json({ message: "An account with this email already exists" });

      const base = rawUsername?.trim() || email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
      let username = base, i = 1;
      while (await storage.getUserByUsername(username)) username = `${base}${i++}`;

      const hashedPassword = await bcrypt.hash(password, 12);
      const user = await storage.createUser({ username, email, password: hashedPassword } as any);
      req.session.userId = user.id;
      sendWelcomeEmail(email, username).catch(() => {});
      res.status(201).json(safeUser(user));
    } catch (err) {
      res.status(500).json({ message: "Server error during signup" });
    }
  });

  app.post(api.auth.login.path, async (req, res) => {
    const ip = req.ip || "unknown";
    if (!checkRateLimit(ip)) return res.status(429).json({ message: "Too many attempts. Wait 15 minutes." });
    try {
      const { email, password, username } = req.body;
      let user = email ? await storage.getUserByEmail(email) : null;
      if (!user && username) user = await storage.getUserByUsername(username);
      if (!user) return res.status(401).json({ message: "Invalid email or password" });

      let valid = false;
      if (user.password.startsWith("$2")) {
        valid = await bcrypt.compare(password, user.password);
      } else {
        valid = user.password === password;
        if (valid) {
          const hashed = await bcrypt.hash(password, 12);
          await storage.updateUser(user.id, { password: hashed } as any);
        }
      }
      if (!valid) return res.status(401).json({ message: "Invalid email or password" });

      resetRateLimit(ip);
      req.session.userId = user.id;
      res.json(safeUser(user));
    } catch { res.status(400).json({ message: "Invalid input" }); }
  });

  app.post(api.auth.logout.path, (req, res) => {
    req.session.destroy(() => res.json({ message: "Logged out" }));
  });

  app.get(api.auth.me.path, async (req, res) => {
    if (!req.session.userId) return res.json(null);
    const user = await storage.getUser(req.session.userId);
    if (!user) return res.json(null);
    res.json(safeUser(user));
  });

  app.patch("/api/user/onboarding", requireAuth, async (req, res) => {
    try {
      const { fullName, brandName, country, instagram, tiktok, website, launchReady } = req.body;
      const user = await storage.updateUser(req.session.userId, {
        fullName, brandName, country, instagram, tiktok, website,
        launchReady: !!launchReady, onboardingComplete: true,
      } as any);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json(safeUser(user));
    } catch { res.status(400).json({ message: "Invalid input" }); }
  });

  // ── Stats Route ───────────────────────────────────────────────────────────
  app.get("/api/stats", async (_req, res) => {
    const allCampaigns = await storage.getCampaigns();
    const liveCampaigns = allCampaigns.filter(c => c.status === "approved");
    const allBackings = await storage.getAllBackings();
    const totalFunded = liveCampaigns.reduce((sum, c) => sum + (c.currentAmount || 0), 0);
    const uniqueBackers = new Set(allBackings.map(b => b.userId)).size;
    res.json({
      liveProjects: liveCampaigns.length,
      totalFunded,
      totalBackers: uniqueBackers,
    });
  });

  app.get("/api/auth/google/callback-url", (_req, res) => {
    res.json({ callbackUrl: GOOGLE_CALLBACK_URL, enabled: googleEnabled });
  });

  app.get("/api/auth/google/status", (_req, res) => res.json({ enabled: googleEnabled }));
  app.get("/api/auth/google",
    (req, res, next) => { if (!googleEnabled) return res.status(501).json({ message: "Google Sign-In not configured" }); next(); },
    passport.authenticate("google", { scope: ["profile", "email"] })
  );
  app.get("/api/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/login?error=google" }),
    (req: any, res) => { if (req.user) req.session.userId = req.user.id; res.redirect("/onboarding"); }
  );

  // ── Public Creator Profile ───────────────────────────────────────────────

  app.get("/api/users/:id/profile", async (req, res) => {
    const user = await storage.getUser(Number(req.params.id));
    if (!user) return res.status(404).json({ message: "Not found" });
    res.json({
      id: user.id,
      fullName: user.fullName,
      brandName: user.brandName,
      country: user.country,
      instagram: user.instagram,
      tiktok: user.tiktok,
      website: user.website,
    });
  });

  // ── Campaign Routes ──────────────────────────────────────────────────────

  app.get(api.campaigns.list.path, async (req, res) => {
    const category = req.query.category as string | undefined;
    const creatorId = req.query.creatorId ? Number(req.query.creatorId) : undefined;
    if (creatorId) return res.json(await storage.getCampaigns({ category, creatorId }));
    res.json(await storage.getCampaigns({ category, status: "approved" }));
  });

  app.get(api.campaigns.get.path, async (req, res) => {
    const campaign = await storage.getCampaign(Number(req.params.id));
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    const creator = await storage.getUser(campaign.creatorId);
    res.json({
      ...campaign,
      creatorName: creator?.fullName || creator?.brandName || creator?.username || "Creator",
      creatorInstagram: creator?.instagram,
      creatorTiktok: creator?.tiktok,
      creatorWebsite: creator?.website,
    });
  });

  app.post(api.campaigns.create.path, requireAuth, async (req, res) => {
    try {
      const campaign = await storage.createCampaign({ ...req.body, creatorId: req.session.userId });
      if (campaign.status === "pending") {
        const creator = await storage.getUser(req.session.userId);
        sendAdminCampaignNotification(campaign.title, creator?.username || "Unknown", campaign.id).catch(() => {});
      }
      res.status(201).json(campaign);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: "Invalid input" });
    }
  });

  // Update own campaign (creator self-editing)
  app.patch("/api/campaigns/:id", requireAuth, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    if (campaign.creatorId !== req.session.userId) return res.status(403).json({ message: "Forbidden" });

    let updates = { ...req.body };

    // If campaign is live and major fields changed, revert to pending review
    if (campaign.status === "approved" && hasMajorChange(campaign, updates)) {
      updates.status = "pending";
    }

    const updated = await storage.updateCampaign(id, updates);

    // Notify admin if newly submitted for review
    if (
      (updates.status === "pending" || req.body.status === "pending") &&
      campaign.status !== "pending"
    ) {
      const creator = await storage.getUser(req.session.userId);
      sendAdminCampaignNotification(campaign.title, creator?.username || "Unknown", campaign.id).catch(() => {});
    }

    res.json({ ...updated, requiresReview: updates.status === "pending" && campaign.status === "approved" });
  });

  // ── Campaign Followers ───────────────────────────────────────────────────
  app.post("/api/campaigns/:id/follow", async (req, res) => {
    const id = Number(req.params.id);
    const { email } = req.body;
    if (!email || typeof email !== "string" || !email.includes("@"))
      return res.status(400).json({ message: "A valid email address is required" });
    const campaign = await storage.getCampaign(id);
    if (!campaign || campaign.status !== "approved")
      return res.status(404).json({ message: "Campaign not found" });
    await storage.addCampaignFollower(id, email.toLowerCase().trim());
    sendFollowerConfirmationEmail(email.toLowerCase().trim(), campaign.title, id).catch(() => {});
    res.json({ message: "Subscribed" });
  });

  // Get campaign followers (creator of this campaign OR admin)
  app.get("/api/campaigns/:id/followers", requireAuth, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    const user = await storage.getUser(req.session.userId);
    if (campaign.creatorId !== req.session.userId && !user?.isAdmin)
      return res.status(403).json({ message: "Forbidden" });
    const followers = await storage.getCampaignFollowers(id);
    res.json(followers);
  });

  // ── Campaign Updates ──────────────────────────────────────────────────────

  // Public: get updates for a campaign
  app.get("/api/campaigns/:id/updates", async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    res.json(await storage.getCampaignUpdates(id));
  });

  // Creator: post an update
  app.post("/api/campaigns/:id/updates", requireAuth, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    if (campaign.creatorId !== req.session.userId) return res.status(403).json({ message: "Forbidden" });
    const { title, body } = req.body;
    if (!title?.trim() || !body?.trim())
      return res.status(400).json({ message: "Title and body are required" });
    const update = await storage.createCampaignUpdate({ campaignId: id, title: title.trim(), body: body.trim() });
    res.status(201).json(update);
  });

  // ── Static uploads (legacy — backward compat for old /uploads/ URLs) ──────
  const express = await import("express");
  app.use("/uploads", express.default.static(uploadsDir));

  // Serve images stored in the database
  app.get("/api/images/:id", async (req, res) => {
    const img = await storage.getImage(Number(req.params.id));
    if (!img) return res.status(404).end();
    const buf = Buffer.from(img.data, "base64");
    res.setHeader("Content-Type", img.mimeType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(buf);
  });

  // Upload: save to database instead of disk — survives every deployment
  app.post("/api/upload", requireAuth, upload.single("image"), async (req: any, res: any) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    try {
      const data = req.file.buffer.toString("base64");
      const id = await storage.saveImage(data, req.file.mimetype);
      res.json({ url: `/api/images/${id}` });
    } catch (err: any) {
      res.status(500).json({ message: "Image save failed" });
    }
  });

  // ── Admin Routes ─────────────────────────────────────────────────────────

  app.patch("/api/admin/users/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { email, fullName, brandName, country, instagram, tiktok, website } = req.body;
    const updated = await storage.updateUser(id, { email, fullName, brandName, country, instagram, tiktok, website } as any);
    if (!updated) return res.status(404).json({ message: "User not found" });
    res.json({ id: updated.id, username: updated.username, email: updated.email, fullName: updated.fullName });
  });

  app.get("/api/admin/campaigns", requireAdmin, async (req, res) => {
    const status = req.query.status as string | undefined;
    res.json(await storage.getCampaigns({ status }));
  });

  app.patch("/api/admin/campaigns/:id/status", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!["approved", "rejected", "pending", "draft", "completed"].includes(status))
      return res.status(400).json({ message: "Invalid status" });
    const campaign = await storage.setCampaignStatus(id, status);
    if (!campaign) return res.status(404).json({ message: "Not found" });

    const creator = await storage.getUser(campaign.creatorId);
    const creatorEmail = (creator as any)?.email;
    if (creatorEmail) {
      if (status === "approved") sendCampaignApprovedEmail(creatorEmail, campaign.title, campaign.id).catch(() => {});
      if (status === "rejected") sendCampaignRejectedEmail(creatorEmail, campaign.title).catch(() => {});
    }
    res.json(campaign);
  });

  app.patch("/api/admin/campaigns/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    res.json(await storage.updateCampaign(id, req.body));
  });

  // Admin CSV export
  app.get("/api/admin/campaigns/:id/export", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });

    const followers = await storage.getCampaignFollowers(id);
    const rewards: any[] = (campaign.rewards as any[]) ?? [];

    const rows: string[] = [];

    rows.push("=== CAMPAIGN FOLLOWERS / UPDATE SUBSCRIBERS ===");
    rows.push("Email");
    if (followers.length === 0) {
      rows.push("(no subscribers yet)");
    } else {
      followers.forEach(email => rows.push(email));
    }

    rows.push("");
    rows.push("=== REWARD TIERS & STRIPE PAYMENT LINKS ===");
    rows.push('"Reward Title","Description","Stripe Payment Link"');
    if (rewards.length === 0) {
      rows.push("(no rewards configured)");
    } else {
      rewards.forEach(r => {
        const title = `"${(r.title ?? "").replace(/"/g, '""')}"`;
        const desc  = `"${(r.description ?? "").replace(/"/g, '""')}"`;
        const link  = `"${(r.stripeLink ?? "").replace(/"/g, '""')}"`;
        rows.push([title, desc, link].join(","));
      });
    }

    const safeTitle = campaign.title.replace(/[^a-z0-9]/gi, "_").toLowerCase();
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}_export.csv"`);
    res.send(rows.join("\n"));
  });

  app.delete("/api/admin/campaigns/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!await storage.getCampaign(id)) return res.status(404).json({ message: "Not found" });
    await storage.deleteCampaign(id);
    res.json({ message: "Deleted" });
  });

  // Tiers
  app.get(api.tiers.list.path, async (req, res) => {
    res.json(await storage.getTiers(Number(req.params.id)));
  });

  // Backings
  app.post(api.backings.create.path, requireAuth, async (req, res) => {
    try {
      const input = api.backings.create.input.parse(req.body);
      const campaign = await storage.getCampaign(input.campaignId);
      if (!campaign || campaign.status !== "approved")
        return res.status(400).json({ message: "Campaign is not available for backing" });
      res.status(201).json(await storage.createBacking({ ...input, userId: req.session.userId }));
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
    }
  });

  app.get(api.backings.list.path, requireAuth, async (req, res) => {
    res.json(await storage.getBackingsByUser(req.session.userId));
  });

  await seedDatabase();
  return httpServer;
}

async function seedDatabase() {
  const existingAdmin = await storage.getUserByUsername("admin");
  if (!existingAdmin) {
    const hashed = await bcrypt.hash("STARTeir2025!", 12);
    await storage.createUser({ username: "admin", password: hashed, isAdmin: true } as any);
    console.log("Admin account seeded");
  }

  // Fix any campaigns whose image URLs point to ephemeral /uploads/ paths
  await storage.fixEphemeralImageUrls();
}
