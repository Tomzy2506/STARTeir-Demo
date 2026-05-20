import { Navbar } from "@/components/Navbar";
import { useCampaign } from "@/hooks/use-campaigns";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Clock, Share2, AlertCircle, CheckCircle2, Gift, ExternalLink, ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import type { Reward } from "@shared/schema";

export default function ProjectDetail() {
  const [, params] = useRoute("/project/:id");
  const id = parseInt(params?.id || "0");

  const { data: campaign, isLoading } = useCampaign(id);
  const { toast } = useToast();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-20 flex justify-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold">Project Not Found</h1>
        </div>
      </div>
    );
  }

  const percentFunded = Math.min(Math.round((campaign.currentAmount / campaign.goalAmount) * 100), 100);
  const rewards: Reward[] = campaign.rewards ?? [];

  return (
    <div className="min-h-screen bg-background pb-20">
      <Navbar />

      {/* Header */}
      <div className="bg-background pt-10 pb-8 border-b">
        <div className="container mx-auto px-4">
          <div className="flex gap-2 mb-4">
            <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">
              {campaign.category}
            </Badge>
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-bold mb-4">{campaign.title}</h1>
          <p className="text-xl text-muted-foreground max-w-3xl">{campaign.description}</p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">

          {/* Main Content (Left) */}
          <div className="lg:col-span-2 space-y-10">
            {/* Project Image */}
            <div className="aspect-video rounded-2xl overflow-hidden bg-muted shadow-lg">
              {campaign.imageUrl ? (
                <img src={campaign.imageUrl} alt={campaign.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground">
                  No image provided
                </div>
              )}
            </div>

            {/* About */}
            <div className="prose prose-lg max-w-none prose-headings:font-display prose-a:text-primary">
              <h3 className="text-2xl font-bold font-display">About this project</h3>
              <p>{campaign.description}</p>

              {campaign.transparencyInfo && (
                <div className="mt-8 p-6 bg-primary/5 rounded-xl border border-primary/10">
                  <h4 className="text-xl font-bold font-display flex items-center gap-2 mb-3">
                    <AlertCircle className="w-5 h-5 text-primary" />
                    Transparency & Ethics
                  </h4>
                  <p className="text-base text-muted-foreground m-0">{campaign.transparencyInfo}</p>
                </div>
              )}

              {campaign.milestones && campaign.milestones.length > 0 && (
                <div className="mt-8">
                  <h4 className="text-xl font-bold font-display mb-4">Milestones</h4>
                  <div className="space-y-4">
                    {campaign.milestones.map((milestone, idx) => (
                      <div key={idx} className="flex items-start gap-4 p-4 rounded-lg bg-muted/50 border">
                        <div className="mt-1">
                          {milestone.completed
                            ? <CheckCircle2 className="w-5 h-5 text-green-500" />
                            : <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />}
                        </div>
                        <div>
                          <p className={`font-semibold ${milestone.completed ? "text-foreground" : "text-muted-foreground"}`}>{milestone.title}</p>
                          <p className="text-sm text-muted-foreground">Target: €{milestone.target.toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar (Right) */}
          <div className="space-y-6">
            <div className="sticky top-24 space-y-6">

              {/* Progress Card */}
              <Card className="border-2 border-primary/10 shadow-xl shadow-primary/5">
                <CardHeader>
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-3xl font-bold text-primary">€{campaign.currentAmount.toLocaleString()}</span>
                      <span className="text-muted-foreground text-sm">pledged of €{campaign.goalAmount.toLocaleString()} goal</span>
                    </div>
                    <Progress value={percentFunded} className="h-2.5 mt-2" />
                    <div className="flex justify-between text-sm text-muted-foreground pt-1">
                      <span>{percentFunded}% funded</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="font-bold text-foreground text-sm">Campaign active</p>
                      <p className="text-xs text-muted-foreground">Review stage complete</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      toast({ title: "Link copied!" });
                    }}>
                      <Share2 className="w-4 h-4 mr-1.5" /> Share
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1">
                      <AlertCircle className="w-4 h-4 mr-1.5" /> Report
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Creator Card */}
              <Card>
                <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-3">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary/10 text-primary font-bold">
                      {campaign.title.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-sm font-semibold">Project Creator</CardTitle>
                  </div>
                </CardHeader>
              </Card>

              {/* Rewards */}
              {rewards.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-primary" />
                    <h3 className="font-display font-bold text-base">Rewards</h3>
                  </div>
                  {rewards.map((reward, idx) => (
                    <RewardCard key={idx} reward={reward} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RewardCard({ reward }: { reward: Reward }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden hover:border-primary/30 hover:shadow-md transition-all"
      data-testid={`card-reward-${reward.title}`}>
      {reward.imageUrl && (
        <div className="w-full h-32 overflow-hidden bg-gray-100">
          <img src={reward.imageUrl} alt={reward.title} className="w-full h-full object-cover"
            onError={e => { e.currentTarget.parentElement!.style.display = "none"; }} />
        </div>
      )}
      {!reward.imageUrl && (
        <div className="w-full h-20 bg-gradient-to-br from-primary/5 to-primary/10 flex items-center justify-center">
          <ImageIcon className="w-6 h-6 text-primary/30" />
        </div>
      )}
      <div className="p-4 space-y-2">
        <p className="font-semibold text-gray-900 text-sm leading-snug">{reward.title}</p>
        {reward.description && (
          <p className="text-xs text-gray-500 leading-relaxed">{reward.description}</p>
        )}
        {reward.stripeLink && (
          <a
            href={reward.stripeLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors"
            data-testid={`link-reward-${reward.title}`}>
            Back this reward <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}
