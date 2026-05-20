
import { 
  users, campaigns, tiers, backings,
  type User, type InsertUser, 
  type Campaign, type InsertCampaign,
  type Tier, type InsertTier,
  type Backing, type InsertBacking
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser & { isAdmin?: boolean }): Promise<User>;

  // Campaigns
  getCampaigns(filters?: { category?: string; creatorId?: number; status?: string }): Promise<Campaign[]>;
  getCampaign(id: number): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: number, updates: Partial<Campaign>): Promise<Campaign | undefined>;
  deleteCampaign(id: number): Promise<void>;
  updateCampaignFunding(id: number, amountToAdd: number): Promise<void>;
  setCampaignStatus(id: number, status: string): Promise<Campaign | undefined>;

  // Tiers
  getTiers(campaignId: number): Promise<Tier[]>;
  createTier(tier: InsertTier): Promise<Tier>;

  // Backings
  createBacking(backing: InsertBacking): Promise<Backing>;
  getBackingsByUser(userId: number): Promise<Backing[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private campaigns: Map<number, Campaign>;
  private tiers: Map<number, Tier>;
  private backings: Map<number, Backing>;
  
  private userIdCounter = 1;
  private campaignIdCounter = 1;
  private tierIdCounter = 1;
  private backingIdCounter = 1;

  constructor() {
    this.users = new Map();
    this.campaigns = new Map();
    this.tiers = new Map();
    this.backings = new Map();
  }

  // Users
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  async createUser(insertUser: InsertUser & { isAdmin?: boolean }): Promise<User> {
    const id = this.userIdCounter++;
    const user: User = { ...insertUser, id, isAdmin: insertUser.isAdmin ?? false };
    this.users.set(id, user);
    return user;
  }

  // Campaigns
  async getCampaigns(filters?: { category?: string; creatorId?: number; status?: string }): Promise<Campaign[]> {
    let all = Array.from(this.campaigns.values());
    if (filters?.category) {
      all = all.filter(c => c.category === filters.category);
    }
    if (filters?.creatorId) {
      all = all.filter(c => c.creatorId === filters.creatorId);
    }
    if (filters?.status) {
      all = all.filter(c => c.status === filters.status);
    }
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
    };
    this.campaigns.set(id, campaign);
    await this.createTier({ campaignId: id, title: "Supporter", description: "A big thank you from the team!", amount: 10 });
    await this.createTier({ campaignId: id, title: "Early Bird", description: "Get the product before anyone else.", amount: 50 });
    await this.createTier({ campaignId: id, title: "VIP", description: "Special edition + signed thank you.", amount: 100 });
    return campaign;
  }

  async updateCampaign(id: number, updates: Partial<Campaign>): Promise<Campaign | undefined> {
    const campaign = this.campaigns.get(id);
    if (!campaign) return undefined;
    const updated = { ...campaign, ...updates };
    this.campaigns.set(id, updated);
    return updated;
  }

  async setCampaignStatus(id: number, status: string): Promise<Campaign | undefined> {
    const campaign = this.campaigns.get(id);
    if (!campaign) return undefined;
    const updated = { ...campaign, status };
    this.campaigns.set(id, updated);
    return updated;
  }

  async deleteCampaign(id: number): Promise<void> {
    this.campaigns.delete(id);
    const tierIds = Array.from(this.tiers.values()).filter(t => t.campaignId === id).map(t => t.id);
    tierIds.forEach(tid => this.tiers.delete(tid));
  }

  async updateCampaignFunding(id: number, amountToAdd: number): Promise<void> {
    const campaign = this.campaigns.get(id);
    if (campaign) {
      campaign.currentAmount += amountToAdd;
      this.campaigns.set(id, campaign);
    }
  }

  // Tiers
  async getTiers(campaignId: number): Promise<Tier[]> {
    return Array.from(this.tiers.values()).filter(t => t.campaignId === campaignId);
  }

  async createTier(insertTier: InsertTier): Promise<Tier> {
    const id = this.tierIdCounter++;
    const tier: Tier = { ...insertTier, id };
    this.tiers.set(id, tier);
    return tier;
  }

  // Backings
  async createBacking(insertBacking: InsertBacking): Promise<Backing> {
    const id = this.backingIdCounter++;
    const backing: Backing = { ...insertBacking, id, tierId: insertBacking.tierId ?? null };
    this.backings.set(id, backing);
    await this.updateCampaignFunding(insertBacking.campaignId, insertBacking.amount);
    return backing;
  }

  async getBackingsByUser(userId: number): Promise<Backing[]> {
    return Array.from(this.backings.values()).filter(b => b.userId === userId);
  }
}

export const storage = new MemStorage();
