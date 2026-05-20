import fs from "fs";
import path from "path";
import type {
  User, InsertUser,
  Campaign, InsertCampaign,
  Tier, InsertTier,
  Backing, InsertBacking,
} from "@shared/schema";
import type { IStorage } from "./storage";

const DATA_DIR = path.resolve(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function readJson<T>(file: string, fallback: T): T {
  const fp = path.join(DATA_DIR, file);
  try {
    if (fs.existsSync(fp)) return JSON.parse(fs.readFileSync(fp, "utf-8")) as T;
  } catch {}
  return fallback;
}

function writeJson(file: string, data: unknown): void {
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

export class FileStorage implements IStorage {
  private users: Map<number, User>;
  private campaigns: Map<number, Campaign>;
  private tiers: Map<number, Tier>;
  private backings: Map<number, Backing>;

  private userIdCounter: number;
  private campaignIdCounter: number;
  private tierIdCounter: number;
  private backingIdCounter: number;

  constructor() {
    const savedUsers: User[] = readJson("users.json", []);
    const savedCampaigns: Campaign[] = readJson("campaigns.json", []);
    const savedTiers: Tier[] = readJson("tiers.json", []);
    const savedBackings: Backing[] = readJson("backings.json", []);

    this.users = new Map(savedUsers.map(u => [u.id, u]));
    this.campaigns = new Map(savedCampaigns.map(c => [c.id, c]));
    this.tiers = new Map(savedTiers.map(t => [t.id, t]));
    this.backings = new Map(savedBackings.map(b => [b.id, b]));

    this.userIdCounter = savedUsers.length ? Math.max(...savedUsers.map(u => u.id)) + 1 : 1;
    this.campaignIdCounter = savedCampaigns.length ? Math.max(...savedCampaigns.map(c => c.id)) + 1 : 1;
    this.tierIdCounter = savedTiers.length ? Math.max(...savedTiers.map(t => t.id)) + 1 : 1;
    this.backingIdCounter = savedBackings.length ? Math.max(...savedBackings.map(b => b.id)) + 1 : 1;
  }

  private saveUsers() { writeJson("users.json", Array.from(this.users.values())); }
  private saveCampaigns() { writeJson("campaigns.json", Array.from(this.campaigns.values())); }
  private saveTiers() { writeJson("tiers.json", Array.from(this.tiers.values())); }
  private saveBackings() { writeJson("backings.json", Array.from(this.backings.values())); }

  // Users
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => (u as any).email === email);
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => (u as any).googleId === googleId);
  }

  async createUser(insertUser: InsertUser & { isAdmin?: boolean; email?: string; googleId?: string }): Promise<User> {
    const id = this.userIdCounter++;
    const user: User = {
      ...insertUser,
      id,
      isAdmin: insertUser.isAdmin ?? false,
    } as User;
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

  // Campaigns
  async getCampaigns(filters?: { category?: string; creatorId?: number; status?: string }): Promise<Campaign[]> {
    let all = Array.from(this.campaigns.values());
    if (filters?.category) all = all.filter(c => c.category === filters.category);
    if (filters?.creatorId) all = all.filter(c => c.creatorId === filters.creatorId);
    if (filters?.status) all = all.filter(c => c.status === filters.status);
    return all;
  }

  async getCampaign(id: number): Promise<Campaign | undefined> {
    return this.campaigns.get(id);
  }

  async createCampaign(insertCampaign: InsertCampaign): Promise<Campaign> {
    const id = this.campaignIdCounter++;
    const campaign: Campaign = {
      ...insertCampaign,
      id,
      currentAmount: 0,
      status: "pending",
      imageUrl: insertCampaign.imageUrl ?? null,
      transparencyInfo: insertCampaign.transparencyInfo ?? null,
      milestones: insertCampaign.milestones ?? null,
      rewards: insertCampaign.rewards ?? null,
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
    const tierIds = Array.from(this.tiers.values()).filter(t => t.campaignId === id).map(t => t.id);
    tierIds.forEach(tid => this.tiers.delete(tid));
    this.saveCampaigns();
    this.saveTiers();
  }

  async updateCampaignFunding(id: number, amountToAdd: number): Promise<void> {
    const campaign = this.campaigns.get(id);
    if (campaign) {
      campaign.currentAmount += amountToAdd;
      this.campaigns.set(id, campaign);
      this.saveCampaigns();
    }
  }

  async setCampaignStatus(id: number, status: string): Promise<Campaign | undefined> {
    const campaign = this.campaigns.get(id);
    if (!campaign) return undefined;
    const updated = { ...campaign, status };
    this.campaigns.set(id, updated);
    this.saveCampaigns();
    return updated;
  }

  // Tiers
  async getTiers(campaignId: number): Promise<Tier[]> {
    return Array.from(this.tiers.values()).filter(t => t.campaignId === campaignId);
  }

  async createTier(insertTier: InsertTier): Promise<Tier> {
    const id = this.tierIdCounter++;
    const tier: Tier = { ...insertTier, id };
    this.tiers.set(id, tier);
    this.saveTiers();
    return tier;
  }

  // Backings
  async createBacking(insertBacking: InsertBacking): Promise<Backing> {
    const id = this.backingIdCounter++;
    const backing: Backing = { ...insertBacking, id, tierId: insertBacking.tierId ?? null };
    this.backings.set(id, backing);
    this.saveBackings();
    await this.updateCampaignFunding(insertBacking.campaignId, insertBacking.amount);
    return backing;
  }

  async getBackingsByUser(userId: number): Promise<Backing[]> {
    return Array.from(this.backings.values()).filter(b => b.userId === userId);
  }
}
