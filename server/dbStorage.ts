import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, and, SQL } from "drizzle-orm";
import {
  users, campaigns, tiers, backings, campaignFollowers, campaignUpdates, storedImages,
} from "@shared/schema";
import type {
  User, Campaign, Tier, Backing, CampaignUpdate,
  InsertUser, InsertCampaign, InsertTier, InsertBacking,
} from "@shared/schema";
import type { IStorage } from "./storage";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

export class DatabaseStorage implements IStorage {

  // ── Users ─────────────────────────────────────────────────────────────────

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user;
  }

  async createUser(data: any): Promise<User> {
    const [user] = await db.insert(users).values({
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
    }).returning();
    return user;
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return user;
  }

  // ── Campaigns ─────────────────────────────────────────────────────────────

  async getCampaigns(filters?: { category?: string; creatorId?: number; status?: string }): Promise<Campaign[]> {
    const conditions: SQL[] = [];
    if (filters?.category) conditions.push(eq(campaigns.category, filters.category));
    if (filters?.creatorId) conditions.push(eq(campaigns.creatorId, filters.creatorId));
    if (filters?.status) conditions.push(eq(campaigns.status, filters.status));
    if (conditions.length === 0) return db.select().from(campaigns);
    return db.select().from(campaigns).where(and(...conditions));
  }

  async getCampaign(id: number): Promise<Campaign | undefined> {
    const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id));
    return campaign;
  }

  async createCampaign(data: any): Promise<Campaign> {
    const [campaign] = await db.insert(campaigns).values({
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
    }).returning();
    return campaign;
  }

  async updateCampaign(id: number, updates: Partial<Campaign>): Promise<Campaign | undefined> {
    const [campaign] = await db.update(campaigns).set(updates).where(eq(campaigns.id, id)).returning();
    return campaign;
  }

  async deleteCampaign(id: number): Promise<void> {
    await db.delete(tiers).where(eq(tiers.campaignId, id));
    await db.delete(campaigns).where(eq(campaigns.id, id));
  }

  async updateCampaignFunding(id: number, amountToAdd: number): Promise<void> {
    const current = await this.getCampaign(id);
    if (!current) return;
    await db.update(campaigns)
      .set({ currentAmount: current.currentAmount + amountToAdd })
      .where(eq(campaigns.id, id));
  }

  async setCampaignStatus(id: number, status: string): Promise<Campaign | undefined> {
    const [campaign] = await db.update(campaigns).set({ status }).where(eq(campaigns.id, id)).returning();
    return campaign;
  }

  // ── Tiers ─────────────────────────────────────────────────────────────────

  async getTiers(campaignId: number): Promise<Tier[]> {
    return db.select().from(tiers).where(eq(tiers.campaignId, campaignId));
  }

  async createTier(data: InsertTier): Promise<Tier> {
    const [tier] = await db.insert(tiers).values(data).returning();
    return tier;
  }

  // ── Backings ──────────────────────────────────────────────────────────────

  async createBacking(data: InsertBacking): Promise<Backing> {
    const [backing] = await db.insert(backings).values({
      ...data,
      tierId: data.tierId ?? null,
    }).returning();
    await this.updateCampaignFunding(data.campaignId, data.amount);
    return backing;
  }

  async getBackingsByUser(userId: number): Promise<Backing[]> {
    return db.select().from(backings).where(eq(backings.userId, userId));
  }

  async getAllBackings(): Promise<Backing[]> {
    return db.select().from(backings);
  }

  // ── Campaign Followers ────────────────────────────────────────────────────

  async addCampaignFollower(campaignId: number, email: string): Promise<void> {
    const existing = await db.select().from(campaignFollowers)
      .where(and(eq(campaignFollowers.campaignId, campaignId), eq(campaignFollowers.email, email)));
    if (existing.length > 0) return;
    await db.insert(campaignFollowers).values({ campaignId, email });
  }

  async getCampaignFollowers(campaignId: number): Promise<string[]> {
    const rows = await db.select().from(campaignFollowers).where(eq(campaignFollowers.campaignId, campaignId));
    return rows.map(r => r.email);
  }

  // ── Campaign Updates ──────────────────────────────────────────────────────

  async createCampaignUpdate(data: { campaignId: number; title: string; body: string }): Promise<CampaignUpdate> {
    const [update] = await db.insert(campaignUpdates).values(data).returning();
    return { ...update, createdAt: update.createdAt.toISOString() };
  }

  async getCampaignUpdates(campaignId: number): Promise<CampaignUpdate[]> {
    const rows = await db.select().from(campaignUpdates)
      .where(eq(campaignUpdates.campaignId, campaignId))
      .orderBy(campaignUpdates.createdAt);
    return rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })).reverse();
  }

  async getBackerCount(campaignId: number): Promise<number> {
    const rows = await db.select({ id: backings.id }).from(backings).where(eq(backings.campaignId, campaignId));
    return rows.length;
  }

  async saveImage(data: string, mimeType: string): Promise<number> {
    const [img] = await db.insert(storedImages).values({ data, mimeType }).returning({ id: storedImages.id });
    return img.id;
  }

  async getImage(id: number): Promise<{ data: string; mimeType: string } | undefined> {
    const [img] = await db.select().from(storedImages).where(eq(storedImages.id, id));
    return img ? { data: img.data, mimeType: img.mimeType } : undefined;
  }

  async fixEphemeralImageUrls(): Promise<void> {
    const all = await db.select({ id: campaigns.id, imageUrl: campaigns.imageUrl }).from(campaigns);
    for (const c of all) {
      if (c.imageUrl && c.imageUrl.startsWith("/uploads/")) {
        await db.update(campaigns)
          .set({ imageUrl: "/images/rooted-in-culture.jpeg" })
          .where(eq(campaigns.id, c.id));
        console.log(`Fixed imageUrl for campaign ${c.id}: ${c.imageUrl} → /images/rooted-in-culture.jpeg`);
      }
    }
  }
}
