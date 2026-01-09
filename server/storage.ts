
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
  createUser(user: InsertUser): Promise<User>;

  // Campaigns
  getCampaigns(filters?: { category?: string, creatorId?: number }): Promise<Campaign[]>;
  getCampaign(id: number): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaignFunding(id: number, amountToAdd: number): Promise<void>;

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
  private async seedDemoCampaign() {
    // Prevent duplicate seeding on hot reload
    if (this.campaigns.size > 0) return;

    const creator = await this.createUser({
      username: "mochlann",
      password: "demo123" // demo only
    });

    const campaign = await this.createCampaign({
      title: "Mochlann",
      description: `
  Mochlann is an Irish clothing brand rooted in family, heritage, 
  and modern Irish culture.

  This campaign funds our first ethical production run, packaging,
  and storytelling content celebrating Irish identity.
      `,
      category: "Fashion",
      goalAmount: 12000,
      creatorId: creator.id,
      imageUrl: "https://images.unsplash.com/photo-1520975916090-3105956dac38"
    });

    // Fake early traction for demo realism
    await this.updateCampaignFunding(campaign.id, 4200);
  }
  
  private userIdCounter = 1;
  private campaignIdCounter = 1;
  private tierIdCounter = 1;
  private backingIdCounter = 1;

  constructor() {
    this.users = new Map();
    this.campaigns = new Map();
    this.tiers = new Map();
    this.backings = new Map();

    // Seed demo data
    this.seedDemoCampaign();
  }

  // Users
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userIdCounter++;
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  // Campaigns
  async getCampaigns(filters?: { category?: string, creatorId?: number }): Promise<Campaign[]> {
    let all = Array.from(this.campaigns.values());
    if (filters?.category) {
      all = all.filter(c => c.category === filters.category);
    }
    if (filters?.creatorId) {
      all = all.filter(c => c.creatorId === filters.creatorId);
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
      currentAmount: 0 
    };
    this.campaigns.set(id, campaign);
    
    // Create default tiers for the demo if none provided or specifically for Mochlann
    if (insertCampaign.title === "Mochlann") {
      await this.createTier({ campaignId: id, title: "Supporter", description: "A digital thank you and exclusive updates.", amount: 10 });
      await this.createTier({ campaignId: id, title: "Heritage Tee", description: "Organic cotton t-shirt with traditional Irish embroidery.", amount: 45 });
      await this.createTier({ campaignId: id, title: "Aran Fusion Knit", description: "A limited edition modern take on the classic Aran sweater.", amount: 120 });
    } else {
      await this.createTier({ campaignId: id, title: "Supporter", description: "A big thank you!", amount: 10 });
      await this.createTier({ campaignId: id, title: "Early Bird", description: "Get the product early.", amount: 50 });
      await this.createTier({ campaignId: id, title: "VIP", description: "Special edition + signed poster.", amount: 100 });
    }
    
    return campaign;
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
    const backing: Backing = { ...insertBacking, id };
    this.backings.set(id, backing);
    
    // Update campaign funding
    await this.updateCampaignFunding(insertBacking.campaignId, insertBacking.amount);
    
    return backing;
  }

  async getBackingsByUser(userId: number): Promise<Backing[]> {
    return Array.from(this.backings.values()).filter(b => b.userId === userId);
  }
}

export const storage = new MemStorage();
