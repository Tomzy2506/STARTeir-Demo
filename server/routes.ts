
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
  
  // Setup Session
  app.use(
    session({
      store: new SessionStore({ checkPeriod: 86400000 }),
      secret: "demo-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: { secure: false } // Set to true if using https
    })
  );

  // Helper to check auth
  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    next();
  };

  // Auth Routes
  app.post(api.auth.signup.path, async (req, res) => {
    try {
      const input = api.auth.signup.input.parse(req.body);
      const existing = await storage.getUserByUsername(input.username);
      if (existing) {
        return res.status(400).json({ message: "Username already exists" });
      }
      const user = await storage.createUser(input);
      req.session.userId = user.id;
      res.status(201).json(user);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      }
    }
  });

  app.post(api.auth.login.path, async (req, res) => {
    try {
      const input = api.auth.login.input.parse(req.body);
      const user = await storage.getUserByUsername(input.username);
      if (!user || user.password !== input.password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      req.session.userId = user.id;
      res.json(user);
    } catch (err) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.post(api.auth.logout.path, (req, res) => {
    req.session.destroy(() => {
      res.json({ message: "Logged out" });
    });
  });

  app.get(api.auth.me.path, async (req, res) => {
    if (!req.session.userId) {
      return res.json(null);
    }
    const user = await storage.getUser(req.session.userId);
    res.json(user || null);
  });

  // Campaign Routes
  app.get(api.campaigns.list.path, async (req, res) => {
    const category = req.query.category as string | undefined;
    const creatorId = req.query.creatorId ? Number(req.query.creatorId) : undefined;
    const campaigns = await storage.getCampaigns({ category, creatorId });
    res.json(campaigns);
  });

  app.get(api.campaigns.get.path, async (req, res) => {
    const campaign = await storage.getCampaign(Number(req.params.id));
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }
    res.json(campaign);
  });

  app.post(api.campaigns.create.path, requireAuth, async (req, res) => {
    try {
      const input = api.campaigns.create.input.parse(req.body);
      const campaign = await storage.createCampaign({
        ...input,
        creatorId: req.session.userId
      });
      res.status(201).json(campaign);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      }
    }
  });

  // Serve uploaded images as static files
  const express = await import("express");
  app.use("/uploads", express.default.static(uploadsDir));

  // Image Upload Route
  app.post("/api/upload", requireAuth, upload.single("image"), (req: any, res: any) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const url = `/uploads/${req.file.filename}`;
    res.json({ url });
  });

  // Admin Campaign Routes
  app.patch('/api/admin/campaigns/:id', requireAuth, async (req, res) => {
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

  app.delete('/api/admin/campaigns/:id', requireAuth, async (req, res) => {
    const id = Number(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    await storage.deleteCampaign(id);
    res.json({ message: "Deleted" });
  });

  // Tiers Routes
  app.get(api.tiers.list.path, async (req, res) => {
    const tiers = await storage.getTiers(Number(req.params.id));
    res.json(tiers);
  });

  // Backing Routes
  app.post(api.backings.create.path, requireAuth, async (req, res) => {
    try {
      const input = api.backings.create.input.parse(req.body);
      const backing = await storage.createBacking({
        ...input,
        userId: req.session.userId
      });
      res.status(201).json(backing);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      }
    }
  });

  app.get(api.backings.list.path, requireAuth, async (req, res) => {
    const backings = await storage.getBackingsByUser(req.session.userId);
    res.json(backings);
  });

  // Seed Data
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existing = await storage.getCampaigns();
  if (existing.length === 0) {
    // Mo Chlann owner account
    const moclannUser = await storage.createUser({
      username: "moclann",
      password: "MoClann2025"
    });

    // Demo user for other campaigns
    const demoUser = await storage.createUser({ 
      username: "demo", 
      password: "password" 
    });

    // Mo Chlann campaign — owned by moclannUser
    await storage.createCampaign({
      title: "Mo Chlann",
      category: "Clothing",
      description: "Mochlann is a heritage-meets-modern clothing brand dedicated to preserving and revitalizing Irish textile traditions. Our garments blend centuries-old craft with contemporary silhouettes.",
      goalAmount: 15000,
      imageUrl: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=1000",
      creatorId: moclannUser.id,
      transparencyInfo: "We source our wool from local Irish farms and use natural dyes. Our production takes place in a small workshop in Co. Donegal, ensuring fair wages and ethical craft.",
      milestones: [
        { title: "Sourcing Raw Materials", target: 5000, completed: true },
        { title: "Prototype Development", target: 8000, completed: true },
        { title: "Main Production Run", target: 15000, completed: false }
      ]
    });

    await storage.createCampaign({
      title: "Eco-Friendly Coffee Cup",
      category: "Design",
      description: "A reusable cup made from recycled coffee grounds.",
      goalAmount: 5000,
      imageUrl: "https://images.unsplash.com/photo-1517260739337-6799d239ce83?auto=format&fit=crop&q=80&w=1000",
      creatorId: demoUser.id
    });

    await storage.createCampaign({
      title: "Indie Board Game: The Quest",
      category: "Games",
      description: "An adventure board game for 2-4 players set in a fantasy world.",
      goalAmount: 12000,
      imageUrl: "https://images.unsplash.com/photo-1632501641765-e568d28b0015?auto=format&fit=crop&q=80&w=1000",
      creatorId: demoUser.id
    });

    await storage.createCampaign({
      title: "Smart Home Garden",
      category: "Technology",
      description: "Automated indoor garden system for growing herbs and vegetables.",
      goalAmount: 25000,
      imageUrl: "https://images.unsplash.com/photo-1584473457406-6240486418e9?auto=format&fit=crop&q=80&w=1000",
      creatorId: demoUser.id
    });
  }
}
