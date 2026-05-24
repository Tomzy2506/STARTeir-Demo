import { Navbar } from "@/components/Navbar";
import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Globe, Instagram, MapPin, ExternalLink, Loader2, ImageIcon } from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { usePageMeta } from "@/lib/usePageMeta";
import type { Campaign } from "@shared/schema";

type CreatorProfile = {
  id: number;
  fullName: string | null;
  brandName: string | null;
  country: string | null;
  instagram: string | null;
  tiktok: string | null;
  website: string | null;
};

export default function CreatorProfile() {
  const [, params] = useRoute("/creator/:id");
  const creatorId = Number(params?.id || "0");

  const { data: profile, isLoading: profileLoading } = useQuery<CreatorProfile>({
    queryKey: ["/api/users", creatorId, "profile"],
    queryFn: () => fetch(`/api/users/${creatorId}/profile`).then(r => r.json()),
    enabled: !!creatorId,
  });

  const { data: campaigns = [], isLoading: campaignsLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns", "creator", creatorId],
    queryFn: () => fetch(`/api/campaigns?creatorId=${creatorId}`).then(r => r.json()),
    enabled: !!creatorId,
  });

  const displayName = profile?.brandName || profile?.fullName || "Creator";
  const initials = displayName.charAt(0).toUpperCase();
  const liveCampaigns = campaigns.filter(c => c.status === "approved");

  usePageMeta(
    displayName ? `${displayName} — STARTeir Creator` : "Creator Profile",
    `Support ${displayName} on STARTeir. Discover their crowdfunding campaigns and back their creative projects.`
  );

  if (profileLoading) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="flex justify-center items-center py-32">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    </div>
  );

  if (!profile) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Creator not found</h1>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background pb-20">
      <Navbar />

      {/* Hero */}
      <div className="bg-gradient-to-b from-primary/5 to-background border-b">
        <div className="container mx-auto px-4 py-12">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <Avatar className="h-24 w-24 border-4 border-background shadow-lg">
              <AvatarFallback className="bg-primary/15 text-primary font-bold text-3xl">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="text-center sm:text-left">
              {profile.brandName && (
                <h1 className="text-3xl font-display font-bold mb-1">{profile.brandName}</h1>
              )}
              {profile.fullName && profile.fullName !== profile.brandName && (
                <p className="text-muted-foreground text-lg mb-2">{profile.fullName}</p>
              )}
              {!profile.brandName && (
                <h1 className="text-3xl font-display font-bold mb-1">{profile.fullName || "Creator"}</h1>
              )}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3">
                {profile.country && (
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5" /> {profile.country}
                  </span>
                )}
                {profile.instagram && (
                  <a
                    href={profile.instagram.startsWith("http") ? profile.instagram : `https://instagram.com/${profile.instagram.replace(/^@/, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                    data-testid="link-creator-instagram"
                  >
                    <Instagram className="w-3.5 h-3.5" /> Instagram
                  </a>
                )}
                {profile.tiktok && (
                  <a
                    href={profile.tiktok.startsWith("http") ? profile.tiktok : `https://tiktok.com/@${profile.tiktok.replace(/^@/, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                    data-testid="link-creator-tiktok"
                  >
                    <SiTiktok className="w-3.5 h-3.5" /> TikTok
                  </a>
                )}
                {profile.website && (
                  <a
                    href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                    data-testid="link-creator-website"
                  >
                    <Globe className="w-3.5 h-3.5" /> Website
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Campaigns */}
      <div className="container mx-auto px-4 py-10">
        <h2 className="text-xl font-display font-bold mb-6">
          {liveCampaigns.length > 0 ? "Active Campaigns" : "Campaigns"}
        </h2>

        {campaignsLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : liveCampaigns.length === 0 ? (
          <p className="text-muted-foreground text-center py-10">No live campaigns yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {liveCampaigns.map(campaign => (
              <Link key={campaign.id} href={`/project/${campaign.id}`} data-testid={`card-creator-campaign-${campaign.id}`}>
                <div className="rounded-xl border border-border bg-card overflow-hidden hover:shadow-lg hover:border-primary/30 transition-all cursor-pointer group">
                  <div className="w-full h-44 bg-muted overflow-hidden">
                    {campaign.imageUrl
                      ? <img src={campaign.imageUrl} alt={campaign.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><ImageIcon className="w-8 h-8 opacity-30" /></div>}
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="bg-primary/10 text-primary text-xs">{campaign.category}</Badge>
                    </div>
                    <h3 className="font-bold text-base leading-snug group-hover:text-primary transition-colors">{campaign.title}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2">{campaign.description}</p>
                    <div className="pt-1">
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>€{campaign.currentAmount.toLocaleString()} raised</span>
                        <span>of €{campaign.goalAmount.toLocaleString()}</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-1.5">
                        <div
                          className="bg-primary h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, Math.round((campaign.currentAmount / campaign.goalAmount) * 100))}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-primary font-medium pt-1">
                      View campaign <ExternalLink className="w-3 h-3" />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
