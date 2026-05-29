import type {
  User, InsertUser,
  Campaign, InsertCampaign,
  Tier, InsertTier,
  Backing, InsertBacking,
  CampaignUpdate,
} from "@shared/schema";
import { DatabaseStorage } from "./dbStorage";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser & { isAdmin?: boolean; email?: string; googleId?: string }): Promise<User>;
  updateUser(id: number, updates: Partial<User>): Promise<User | undefined>;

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
  getAllBackings(): Promise<Backing[]>;

  // Campaign followers
  addCampaignFollower(campaignId: number, email: string): Promise<void>;
  getCampaignFollowers(campaignId: number): Promise<string[]>;

  // Campaign updates
  createCampaignUpdate(data: { campaignId: number; title: string; body: string }): Promise<CampaignUpdate>;
  getCampaignUpdates(campaignId: number): Promise<CampaignUpdate[]>;

  getBackerCount(campaignId: number): Promise<number>;

  // Persistent image storage
  saveImage(data: string, mimeType: string): Promise<number>;
  getImage(id: number): Promise<{ data: string; mimeType: string } | undefined>;

  // Migrations
  fixEphemeralImageUrls(): Promise<void>;
}

export const storage: IStorage = new DatabaseStorage();
