import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/use-auth";
import { useCampaigns, useMyBackings } from "@/hooks/use-campaigns";
import { useLocation } from "wouter";
import { Loader2, Plus, LayoutDashboard, Heart } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { CampaignCard } from "@/components/CampaignCard";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";

export default function Dashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();

  const { data: allCampaigns } = useCampaigns();
  const { data: backings } = useMyBackings();

  // Redirect if not logged in
  if (!authLoading && !user) {
    setLocation("/login");
    return null;
  }

  // Filter client-side for simplicity since we fetched all
  // Real app would have specific endpoint /api/users/me/campaigns
  const myCampaigns = allCampaigns?.filter(c => c.creatorId === user?.id) || [];
  
  // Get backed campaigns details
  const backedCampaigns = allCampaigns?.filter(c => 
    backings?.some(b => b.campaignId === c.id)
  ) || [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold">Creator Dashboard</h1>
            <p className="text-muted-foreground">Manage your projects and view your contributions.</p>
          </div>
          <Link href="/start">
            <Button className="shadow-lg shadow-primary/20">
              <Plus className="w-4 h-4 mr-2" /> Start New Campaign
            </Button>
          </Link>
        </div>

        <Tabs defaultValue="projects" className="space-y-8">
          <TabsList className="bg-muted/50 p-1 rounded-xl">
            <TabsTrigger value="projects" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm px-6">
              <LayoutDashboard className="w-4 h-4 mr-2" /> My Projects
            </TabsTrigger>
            <TabsTrigger value="backed" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm px-6">
              <Heart className="w-4 h-4 mr-2" /> Backed Projects
            </TabsTrigger>
          </TabsList>

          <TabsContent value="projects" className="space-y-6">
            {myCampaigns.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {myCampaigns.map(campaign => (
                  <CampaignCard key={campaign.id} campaign={campaign} />
                ))}
              </div>
            ) : (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                    <LayoutDashboard className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">No campaigns yet</h3>
                  <p className="text-muted-foreground max-w-sm mb-6">
                    You haven't created any campaigns yet. Start your journey today!
                  </p>
                  <Link href="/start">
                    <Button>Create your first campaign</Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="backed" className="space-y-6">
            {backedCampaigns.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {backedCampaigns.map(campaign => (
                  <CampaignCard key={campaign.id} campaign={campaign} />
                ))}
              </div>
            ) : (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                    <Heart className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">No backed projects</h3>
                  <p className="text-muted-foreground max-w-sm mb-6">
                    You haven't backed any projects yet. Discover amazing ideas to support.
                  </p>
                  <Link href="/discover">
                    <Button variant="outline">Browse Projects</Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
