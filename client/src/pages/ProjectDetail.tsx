import { Navbar } from "@/components/Navbar";
import { useCampaign } from "@/hooks/use-campaigns";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Clock, Share2, AlertCircle, CheckCircle2, Gift, ExternalLink,
  ImageIcon, Globe, Instagram, CalendarClock, ShieldCheck, Info
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import type { Reward } from "@shared/schema";

export default function ProjectDetail() {
  const [, params] = useRoute("/project/:id");
  const id = parseInt(params?.id || "0");
  const { data: campaign, isLoading } = useCampaign(id);
  const { toast } = useToast();

  if (isLoading) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-20 flex justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    </div>
  );

  if (!campaign) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Campaign Not Found</h1>
      </div>
    </div>
  );

  const pct = Math.min(Math.round((campaign.currentAmount / campaign.goalAmount) * 100), 100);
  const rewards: Reward[] = (campaign as any).rewards ?? [];
  const creatorName: string = (campaign as any).creatorName || "Creator";

  return (
    <div className="min-h-screen bg-background pb-20">
      <Navbar />

      {/* Header */}
      <div className="bg-background pt-10 pb-8 border-b">
        <div className="container mx-auto px-4">
          <div className="flex gap-2 mb-4">
            <Badge variant="secondary" className="bg-primary/10 text-primary">{campaign.category}</Badge>
            <Badge variant="outline" className="text-xs text-muted-foreground border-dashed">Pilot Campaign</Badge>
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-bold mb-4">{campaign.title}</h1>
          <p className="text-xl text-muted-foreground max-w-3xl">{campaign.description}</p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">

          {/* Left: Main content */}
          <div className="lg:col-span-2 space-y-10">
            {/* Cover image */}
            <div className="aspect-video rounded-2xl overflow-hidden bg-muted shadow-lg">
              {campaign.imageUrl
                ? <img src={campaign.imageUrl} alt={campaign.title} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center text-muted-foreground">No image provided</div>}
            </div>

            {/* Pilot notice */}
            <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4">
              <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700">
                <strong>Payments are processed securely through Stripe.</strong> STARTeir is currently running pilot campaigns — all projects are reviewed by our team before going live.
              </p>
            </div>

            {/* Story */}
            <div className="space-y-6">
              <h3 className="text-2xl font-bold font-display">About this project</h3>
              <div className="prose prose-lg max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap">
                {(campaign as any).fullStory || campaign.description}
              </div>

              {/* Transparency */}
              {campaign.transparencyInfo && (
                <div className="mt-4 p-6 bg-primary/5 rounded-xl border border-primary/10">
                  <h4 className="text-lg font-bold font-display flex items-center gap-2 mb-3">
                    <AlertCircle className="w-5 h-5 text-primary" /> Transparency & Ethics
                  </h4>
                  <p className="text-base text-muted-foreground">{campaign.transparencyInfo}</p>
                </div>
              )}

              {/* Timeline & Policy */}
              {((campaign as any).deliveryDate || (campaign as any).refundPolicy) && (
                <div className="grid md:grid-cols-2 gap-4 mt-4">
                  {(campaign as any).deliveryDate && (
                    <div className="p-5 rounded-xl bg-gray-50 border border-gray-200">
                      <div className="flex items-center gap-2 mb-2">
                        <CalendarClock className="w-5 h-5 text-primary" />
                        <span className="font-semibold text-gray-800">Estimated Delivery</span>
                      </div>
                      <p className="text-gray-600 text-sm">{(campaign as any).deliveryDate}</p>
                    </div>
                  )}
                  {(campaign as any).refundPolicy && (
                    <div className="p-5 rounded-xl bg-gray-50 border border-gray-200">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck className="w-5 h-5 text-primary" />
                        <span className="font-semibold text-gray-800">Refund Policy</span>
                      </div>
                      <p className="text-gray-600 text-sm">{(campaign as any).refundPolicy}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Milestones */}
              {campaign.milestones && campaign.milestones.length > 0 && (
                <div>
                  <h4 className="text-xl font-bold font-display mb-4">Milestones</h4>
                  <div className="space-y-3">
                    {campaign.milestones.map((m, i) => (
                      <div key={i} className="flex items-start gap-4 p-4 rounded-lg bg-muted/50 border">
                        <div className="mt-0.5">
                          {m.completed
                            ? <CheckCircle2 className="w-5 h-5 text-green-500" />
                            : <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />}
                        </div>
                        <div>
                          <p className={`font-semibold ${m.completed ? "text-foreground" : "text-muted-foreground"}`}>{m.title}</p>
                          <p className="text-sm text-muted-foreground">Target: €{m.target.toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Sidebar */}
          <div className="space-y-6">
            <div className="sticky top-24 space-y-5">

              {/* Progress */}
              <Card className="border-2 border-primary/10 shadow-xl shadow-primary/5">
                <CardHeader>
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-3xl font-bold text-primary">€{campaign.currentAmount.toLocaleString()}</span>
                      <span className="text-muted-foreground text-sm">of €{campaign.goalAmount.toLocaleString()} goal</span>
                    </div>
                    <Progress value={pct} className="h-2.5" />
                    <p className="text-sm text-muted-foreground">{pct}% funded</p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button variant="outline" className="w-full" onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    toast({ title: "Link copied to clipboard!" });
                  }}>
                    <Share2 className="w-4 h-4 mr-2" /> Share this campaign
                  </Button>
                </CardContent>
              </Card>

              {/* Creator */}
              <Card className="border border-gray-200">
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm">
                        {creatorName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold text-sm text-gray-900">{creatorName}</p>
                      <p className="text-xs text-muted-foreground">Campaign Creator</p>
                    </div>
                  </div>
                  {/* Social links if available */}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(campaign as any).creatorInstagram && (
                      <a href={(campaign as any).creatorInstagram} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-gray-500 hover:text-primary transition-colors">
                        <Instagram className="w-3.5 h-3.5" /> Instagram
                      </a>
                    )}
                    {(campaign as any).creatorWebsite && (
                      <a href={(campaign as any).creatorWebsite} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-gray-500 hover:text-primary transition-colors">
                        <Globe className="w-3.5 h-3.5" /> Website
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Rewards */}
              {rewards.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-primary" />
                    <h3 className="font-display font-bold text-base">Back this project</h3>
                  </div>
                  {rewards.map((reward, i) => (
                    <RewardCard key={i} reward={reward} />
                  ))}
                </div>
              )}

              {/* Trust badge */}
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-500">
                <ShieldCheck className="w-4 h-4 text-green-600 flex-shrink-0" />
                Payments processed securely via Stripe. STARTeir Pilot Platform.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RewardCard({ reward }: { reward: Reward }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-md transition-all">
      {reward.imageUrl && (
        <div className="w-full h-32 overflow-hidden bg-gray-100">
          <img src={reward.imageUrl} alt={reward.title} className="w-full h-full object-cover"
            onError={e => { e.currentTarget.parentElement!.style.display = "none"; }} />
        </div>
      )}
      {!reward.imageUrl && (
        <div className="w-full h-16 bg-gradient-to-br from-primary/5 to-primary/10 flex items-center justify-center">
          <ImageIcon className="w-5 h-5 text-primary/30" />
        </div>
      )}
      <div className="p-4 space-y-2">
        <p className="font-semibold text-gray-900 text-sm">{reward.title}</p>
        {reward.description && <p className="text-xs text-gray-500 leading-relaxed">{reward.description}</p>}
        {reward.stripeLink ? (
          <a href={reward.stripeLink} target="_blank" rel="noopener noreferrer"
            className="mt-2 flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors">
            Back this reward <ExternalLink className="w-3 h-3" />
          </a>
        ) : (
          <p className="text-xs text-gray-400 italic">Payment link coming soon</p>
        )}
      </div>
    </div>
  );
}
