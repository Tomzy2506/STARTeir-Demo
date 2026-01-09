import { Input } from "@/components/ui/input";
import { Navbar } from "@/components/Navbar";
import { useCampaign, useTiers, useBackProject } from "@/hooks/use-campaigns";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Clock, Share2, AlertCircle, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function ProjectDetail() {
  const [match, params] = useRoute("/project/:id");
  const id = parseInt(params?.id || "0");
  
  const { data: campaign, isLoading: campaignLoading } = useCampaign(id);
  const { data: tiers, isLoading: tiersLoading } = useTiers(id);
  const { user } = useAuth();
  const { toast } = useToast();
  const backProject = useBackProject();

  if (campaignLoading || tiersLoading) {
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

  const handleBack = (tierId: number | null, amount: number) => {
    if (!user) {
      toast({ title: "Please login", description: "You need to be logged in to back a project.", variant: "destructive" });
      return;
    }
    
    backProject.mutate({
      campaignId: campaign.id,
      userId: user.id, // In real backend usually derived from session
      tierId: tierId,
      amount: amount
    });
  };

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

            {/* About Section */}
            <div className="prose prose-lg max-w-none prose-headings:font-display prose-a:text-primary">
              <h3 className="text-2xl font-bold font-display">About this project</h3>
              <p>
                {campaign.description}
              </p>

              {campaign.transparencyInfo && (
                <div className="mt-8 p-6 bg-primary/5 rounded-xl border border-primary/10">
                  <h4 className="text-xl font-bold font-display flex items-center gap-2 mb-3">
                    <AlertCircle className="w-5 h-5 text-primary" />
                    Transparency & Ethics
                  </h4>
                  <p className="text-base text-muted-foreground m-0">
                    {campaign.transparencyInfo}
                  </p>
                </div>
              )}

              {campaign.milestones && campaign.milestones.length > 0 && (
                <div className="mt-8">
                  <h4 className="text-xl font-bold font-display mb-4">Milestones</h4>
                  <div className="space-y-4">
                    {campaign.milestones.map((milestone, idx) => (
                      <div key={idx} className="flex items-start gap-4 p-4 rounded-lg bg-muted/50 border">
                        <div className="mt-1">
                          {milestone.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                          ) : (
                            <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />
                          )}
                        </div>
                        <div>
                          <p className={`font-semibold ${milestone.completed ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {milestone.title}
                          </p>
                          <p className="text-sm text-muted-foreground">Target: ${milestone.target.toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar (Right) */}
          <div className="space-y-8">
            {/* Progress Card */}
            <div className="sticky top-24 space-y-8">
              <Card className="border-2 border-primary/10 shadow-xl shadow-primary/5">
                <CardHeader>
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-bold text-primary">${campaign.currentAmount.toLocaleString()}</span>
                      <span className="text-muted-foreground">pledged of ${campaign.goalAmount.toLocaleString()} goal</span>
                    </div>
                    <Progress value={percentFunded} className="h-3" />
                    <div className="flex justify-between text-sm text-muted-foreground pt-1">
                      <span>{percentFunded}% funded</span>
                      <span>124 backers</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="font-bold text-foreground">28</p>
                      <p className="text-xs text-muted-foreground uppercase">Days to go</p>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <Button 
                      className="w-full h-12 text-lg font-semibold shadow-lg shadow-primary/20 hover:shadow-primary/30" 
                      onClick={() => document.getElementById('tiers')?.scrollIntoView({ behavior: 'smooth' })}
                    >
                      Back this project
                    </Button>
                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1">
                        <Share2 className="w-4 h-4 mr-2" /> Share
                      </Button>
                      <Button variant="outline" className="flex-1">
                        <AlertCircle className="w-4 h-4 mr-2" /> Report
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Creator Card */}
              <Card>
                <CardHeader className="flex flex-row items-center gap-4 space-y-0">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback>CR</AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-base">Project Creator</CardTitle>
                    <CardDescription>Created 2 campaigns</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Passionate creator building amazing things for the community.
                  </p>
                </CardContent>
              </Card>

              {/* Tiers List */}
              <div id="tiers" className="space-y-4">
                <h3 className="font-display font-bold text-xl">Support</h3>
                
                {/* Default Tier */}
                <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
                  <CardHeader>
                    <CardTitle className="text-lg">Make a pledge without a reward</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted p-4 rounded-lg mb-4">
                      <Input 
                        type="number" 
                        placeholder="Pledge amount" 
                        className="bg-background border-none shadow-inner"
                        defaultValue={10}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Back it because you believe in it. Support the project for no reward, just because it speaks to you.
                    </p>
                  </CardContent>
                  <CardFooter>
                    <Button 
                      variant="secondary" 
                      className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                      onClick={() => handleBack(null, 10)}
                      disabled={backProject.isPending}
                    >
                      Continue
                    </Button>
                  </CardFooter>
                </Card>

                {/* Defined Tiers */}
                {tiers?.map((tier) => (
                  <Card key={tier.id} className="hover:border-primary/50 transition-colors cursor-pointer group">
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg">{tier.title}</CardTitle>
                        <Badge variant="outline" className="font-bold border-primary text-primary">
                          ${tier.amount}+
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground mb-4">{tier.description}</p>
                      <ul className="text-sm space-y-2 mb-4">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-green-500" /> 
                          <span>Includes all previous rewards</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-green-500" /> 
                          <span>Estimated delivery: Oct 2024</span>
                        </li>
                      </ul>
                    </CardContent>
                    <CardFooter>
                      <Button 
                        className="w-full bg-foreground text-background hover:bg-primary hover:text-primary-foreground transition-all"
                        onClick={() => handleBack(tier.id, tier.amount)}
                        disabled={backProject.isPending}
                      >
                        Select this reward
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
