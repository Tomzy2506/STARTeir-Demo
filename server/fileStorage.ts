import fs from "fs";
import path from "path";
import type { User, Campaign, Tier, Backing, CampaignFollower, CampaignUpdate, InsertUser, InsertCampaign, InsertTier, InsertBacking } from "@shared/schema";
import type { IStorage } from "./storage";

const DATA_DIR = path.resolve(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function readJson<T>(file: string, fallback: T): T {
  const fp = path.join(DATA_DIR, file);
  try { if (fs.existsSync(fp)) return JSON.parse(fs.readFileSync(fp, "utf-8")) as T; } catch {}
  return fallback;
}
function writeJson(file: string, data: unknown) {
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

export class FileStorage implements IStorage {
  private users: Map<number, User>;
  private campaigns: Map<number, Campaign>;
  private tiers: Map<number, Tier>;
  private backings: Map<number, Backing>;
  private followers: Map<number, CampaignFollower>;
  private updates: Map<number, CampaignUpdate>;
  private userIdCounter: number;
  private campaignIdCounter: number;
  private tierIdCounter: number;
  private backingIdCounter: number;
  private followerIdCounter: number;
  private updateIdCounter: number;

  constructor() {
    const u: User[] = readJson("users.json", []);
    const c: Campaign[] = readJson("campaigns.json", []);
    const t: Tier[] = readJson("tiers.json", []);
    const b: Backing[] = readJson("backings.json", []);
    const f: CampaignFollower[] = readJson("followers.json", []);
    const up: CampaignUpdate[] = readJson("updates.json", []);
    this.users = new Map(u.map(x => [x.id, x]));
    this.campaigns = new Map(c.map(x => [x.id, x]));
    this.tiers = new Map(t.map(x => [x.id, x]));
    this.backings = new Map(b.map(x => [x.id, x]));
    this.followers = new Map(f.map(x => [x.id, x]));
    this.updates = new Map(up.map(x => [x.id, x]));
    this.userIdCounter = u.length ? Math.max(...u.map(x => x.id)) + 1 : 1;
    this.campaignIdCounter = c.length ? Math.max(...c.map(x => x.id)) + 1 : 1;
    this.tierIdCounter = t.length ? Math.max(...t.map(x => x.id)) + 1 : 1;
    this.backingIdCounter = b.length ? Math.max(...b.map(x => x.id)) + 1 : 1;
    this.followerIdCounter = f.length ? Math.max(...f.map(x => x.id)) + 1 : 1;
    this.updateIdCounter = up.length ? Math.max(...up.map(x => x.id)) + 1 : 1;
  }

  private saveUsers() { writeJson("users.json", Array.from(this.users.values())); }
  private saveCampaigns() { writeJson("campaigns.json", Array.from(this.campaigns.values())); }
  private saveTiers() { writeJson("tiers.json", Array.from(this.tiers.values())); }
  private saveBackings() { writeJson("backings.json", Array.from(this.backings.values())); }
  private saveFollowers() { writeJson("followers.json", Array.from(this.followers.values())); }
  private saveUpdates() { writeJson("updates.json", Array.from(this.updates.values())); }

  async getUser(id: number) { return this.users.get(id); }
  async getUserByUsername(username: string) { return Array.from(this.users.values()).find(u => u.username === username); }
  async getUserByEmail(email: string) { return Array.from(this.users.values()).find(u => (u as any).email === email); }
  async getUserByGoogleId(googleId: string) { return Array.from(this.users.values()).find(u => (u as any).googleId === googleId); }

  async createUser(data: any): Promise<User> {
    const id = this.userIdCounter++;
    const user: User = {
      id,
      username: data.username,
      email: data.email ?? null,
      password: data.password ?? "",
      isAdmin: data.isAdmin ?? false,
      fullName: data.fullName ?? null,
      brandName: data.brandName ?? null,
      country: data.country ?? null,
      instagram: data.instagram ?? null,
      tiktok: data.tiktok ?? null,
      website: data.website ?? null,
      launchReady: data.launchReady ?? null,
      onboardingComplete: data.onboardingComplete ?? false,
      googleId: data.googleId ?? null,
    };
    this.users.set(id, user);
    this.saveUsers();
    return user;
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    const updated = { ...user, ...updates };
    this.users.set(id, updated);
    this.saveUsers();
    return updated;
  }

  async getCampaigns(filters?: { category?: string; creatorId?: number; status?: string }): Promise<Campaign[]> {
    let all = Array.from(this.campaigns.values());
    if (filters?.category) all = all.filter(c => c.category === filters.category);
    if (filters?.creatorId) all = all.filter(c => c.creatorId === filters.creatorId);
    if (filters?.status) all = all.filter(c => c.status === filters.status);
    return all;
  }

  async getCampaign(id: number) { return this.campaigns.get(id); }

  async createCampaign(data: any): Promise<Campaign> {
    const id = this.campaignIdCounter++;
    const campaign: Campaign = {
      id,
      title: data.title,
      category: data.category,
      description: data.description,
      fullStory: data.fullStory ?? null,
      goalAmount: data.goalAmount,
      currentAmount: 0,
      imageUrl: data.imageUrl ?? null,
      creatorId: data.creatorId,
      transparencyInfo: data.transparencyInfo ?? null,
      milestones: data.milestones ?? null,
      rewards: data.rewards ?? null,
      deliveryDate: data.deliveryDate ?? null,
      refundPolicy: data.refundPolicy ?? null,
      status: data.status ?? "draft",
    };
    this.campaigns.set(id, campaign);
    this.saveCampaigns();
    return campaign;
  }

  async updateCampaign(id: number, updates: Partial<Campaign>): Promise<Campaign | undefined> {
    const campaign = this.campaigns.get(id);
    if (!campaign) return undefined;
    const updated = { ...campaign, ...updates };
    this.campaigns.set(id, updated);
    this.saveCampaigns();
    return updated;
  }

  async deleteCampaign(id: number): Promise<void> {
    this.campaigns.delete(id);
    Array.from(this.tiers.values()).filter(t => t.campaignId === id).forEach(t => this.tiers.delete(t.id));
    this.saveCampaigns();
    this.saveTiers();
  }

  async updateCampaignFunding(id: number, amount: number): Promise<void> {
    const c = this.campaigns.get(id);
    if (c) { c.currentAmount += amount; this.campaigns.set(id, c); this.saveCampaigns(); }
  }

  async setCampaignStatus(id: number, status: string): Promise<Campaign | undefined> {
    const c = this.campaigns.get(id);
    if (!c) return undefined;
    const updated = { ...c, status };
    this.campaigns.set(id, updated);
    this.saveCampaigns();
    return updated;
  }

  async getTiers(campaignId: number) { return Array.from(this.tiers.values()).filter(t => t.campaignId === campaignId); }
  async createTier(data: InsertTier): Promise<Tier> {
    const id = this.tierIdCounter++;
    const tier: Tier = { ...data, id };
    this.tiers.set(id, tier);
    this.saveTiers();
    return tier;
  }

  async createBacking(data: InsertBacking): Promise<Backing> {
    const id = this.backingIdCounter++;
    const backing: Backing = { ...data, id, tierId: data.tierId ?? null };
    this.backings.set(id, backing);
    this.saveBackings();
    await this.updateCampaignFunding(data.campaignId, data.amount);
    return backing;
  }

  async getBackingsByUser(userId: number) { return Array.from(this.backings.values()).filter(b => b.userId === userId); }
  async getAllBackings() { return Array.from(this.backings.values()); }

  async addCampaignFollower(campaignId: number, email: string): Promise<void> {
    const existing = Array.from(this.followers.values()).find(f => f.campaignId === campaignId && f.email === email);
    if (existing) return;
    const id = this.followerIdCounter++;
    this.followers.set(id, { id, campaignId, email });
    this.saveFollowers();
  }

  async getCampaignFollowers(campaignId: number): Promise<string[]> {
    return Array.from(this.followers.values()).filter(f => f.campaignId === campaignId).map(f => f.email);
  }

  async createCampaignUpdate(data: { campaignId: number; title: string; body: string }): Promise<CampaignUpdate> {
    const id = this.updateIdCounter++;
    const update: CampaignUpdate = {
      id,
      campaignId: data.campaignId,
      title: data.title,
      body: data.body,
      createdAt: new Date().toISOString(),
    };
    this.updates.set(id, update);
    this.saveUpdates();
    return update;
  }

  async getCampaignUpdates(campaignId: number): Promise<CampaignUpdate[]> {
    return Array.from(this.updates.values())
      .filter(u => u.campaignId === campaignId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async saveImage(_data: string, _mimeType: string): Promise<number> {
    throw new Error("saveImage not supported in FileStorage");
  }

  async getImage(_id: number): Promise<{ data: string; mimeType: string } | undefined> {
    return undefined;
  }

  async fixEphemeralImageUrls(): Promise<void> {}
}
