
import { pgTable, text, serial, integer, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email"),
  password: text("password").notNull(),
  isAdmin: boolean("is_admin").default(false).notNull(),
  fullName: text("full_name"),
  brandName: text("brand_name"),
  country: text("country"),
  instagram: text("instagram"),
  tiktok: text("tiktok"),
  website: text("website"),
  launchReady: boolean("launch_ready"),
  onboardingComplete: boolean("onboarding_complete").default(false),
  googleId: text("google_id"),
});

export const rewardSchema = z.object({
  title: z.string().min(1),
  description: z.string(),
  stripeLink: z.string().optional(),
  imageUrl: z.string().optional(),
});
export type Reward = z.infer<typeof rewardSchema>;

export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  fullStory: text("full_story"),
  goalAmount: integer("goal_amount").notNull(),
  currentAmount: integer("current_amount").default(0).notNull(),
  imageUrl: text("image_url"),
  creatorId: integer("creator_id").notNull(),
  transparencyInfo: text("transparency_info"),
  milestones: jsonb("milestones").$type<{ title: string; target: number; completed: boolean }[]>(),
  rewards: jsonb("rewards").$type<Reward[]>(),
  galleryImages: jsonb("gallery_images").$type<string[]>(),
  imageFit: text("image_fit").default("cover"),
  timeline: jsonb("timeline").$type<{ title: string; date: string; description: string }[]>(),
  endDate: text("end_date"),
  deliveryDate: text("delivery_date"),
  refundPolicy: text("refund_policy"),
  status: text("status").default("draft").notNull(),
});

export const tiers = pgTable("tiers", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  amount: integer("amount").notNull(),
});

export const backings = pgTable("backings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  campaignId: integer("campaign_id").notNull(),
  amount: integer("amount").notNull(),
  tierId: integer("tier_id"),
});

export const storedImages = pgTable("stored_images", {
  id: serial("id").primaryKey(),
  data: text("data").notNull(),
  mimeType: text("mime_type").notNull().default("image/jpeg"),
});

export const campaignFollowers = pgTable("campaign_followers", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  email: text("email").notNull(),
});

export const campaignUpdates = pgTable("campaign_updates", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type CampaignFollower = typeof campaignFollowers.$inferSelect;
export type CampaignUpdate = {
  id: number;
  campaignId: number;
  title: string;
  body: string;
  createdAt: string;
};

export const insertUserSchema = createInsertSchema(users).omit({ id: true, isAdmin: true, onboardingComplete: true });
export const insertCampaignSchema = createInsertSchema(campaigns).omit({ id: true, currentAmount: true });
export const insertTierSchema = createInsertSchema(tiers).omit({ id: true });
export const insertBackingSchema = createInsertSchema(backings).omit({ id: true });

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Tier = typeof tiers.$inferSelect;
export type InsertTier = z.infer<typeof insertTierSchema>;
export type Backing = typeof backings.$inferSelect;
export type InsertBacking = z.infer<typeof insertBackingSchema>;
