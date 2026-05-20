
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
      cookie: { secure: false }
    })
  );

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
      const input = api.auth.signup.input.parse(req.body);
      const existing = await storage.getUserByUsername(input.username);
      if (existing) return res.status(400).json({ message: "Username already exists" });
      const user = await storage.createUser(input);
      req.session.userId = user.id;
      res.status(201).json(user);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
    }
  });

  app.post(api.auth.login.path, async (req, res) => {
    try {
      const input = api.auth.login.input.parse(req.body);
      const user = await storage.getUserByUsername(input.username);
      if (!user || user.password !== input.password)
        return res.status(401).json({ message: "Invalid credentials" });
      req.session.userId = user.id;
      res.json(user);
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
    res.json(user || null);
  });

  // Public Campaign Routes — only approved campaigns visible publicly
  app.get(api.campaigns.list.path, async (req, res) => {
    const category = req.query.category as string | undefined;
    const creatorId = req.query.creatorId ? Number(req.query.creatorId) : undefined;
    // If a creatorId is requested (own dashboard), return all statuses for that user
    // Otherwise only return approved campaigns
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

  // Admin — get all campaigns (with optional status filter)
  app.get("/api/admin/campaigns", requireAdmin, async (req, res) => {
    const status = req.query.status as string | undefined;
    const campaigns = await storage.getCampaigns({ status });
    res.json(campaigns);
  });

  // Admin — approve or reject a campaign
  app.patch("/api/admin/campaigns/:id/status", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!["approved", "rejected", "pending"].includes(status))
      return res.status(400).json({ message: "Invalid status" });
    const campaign = await storage.setCampaignStatus(id, status);
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    res.json(campaign);
  });

  // Admin — edit a campaign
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

  // Admin — delete a campaign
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
      // Only allow backing approved campaigns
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
  // Only seed if no users exist yet
  const existingAdmin = await storage.getUserByUsername("admin");
  if (!existingAdmin) {
    await storage.createUser({
      username: "admin",
      password: "STARTeir2025!",
      isAdmin: true,
    });
  }
}
