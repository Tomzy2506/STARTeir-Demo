import { useState, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { usePageMeta } from "@/lib/usePageMeta";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Plus, LayoutDashboard, User, Eye, Pencil, Send, Clock, CheckCircle2, XCircle, FileText, Globe } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { Campaign } from "@shared/schema";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  draft:    { label: "Draft",           color: "bg-gray-100 text-gray-700",    icon: FileText },
  pending:  { label: "Under Review",    color: "bg-yellow-100 text-yellow-800", icon: Clock },
  approved: { label: "Live",            color: "bg-green-100 text-green-800",   icon: CheckCircle2 },
  rejected: { label: "Not Approved",   color: "bg-red-100 text-red-800",       icon: XCircle },
  completed:{ label: "Completed",       color: "bg-blue-100 text-blue-800",     icon: CheckCircle2 },
};

export default function Dashboard() {
  usePageMeta("My Dashboard", "Manage your STARTeir campaigns, track funding progress, and update your creator profile.");
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!authLoading && !user) setLocation("/login");
  }, [authLoading, user]);

  const { data: myCampaigns = [], isLoading: campaignsLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns", "mine", user?.id],
    queryFn: () => fetch(`/api/campaigns?creatorId=${user!.id}`).then(r => r.json()),
    enabled: !!user,
  });

  const submitMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/campaigns/${id}`, { status: "pending" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", "mine"] });
      toast({ title: "Submitted for review!", description: "We'll notify you once it's approved." });
    },
  });

  if (authLoading || !user) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold">
              {user.brandName ? `${user.brandName}'s Dashboard` : "Creator Dashboard"}
            </h1>
            <p className="text-muted-foreground">Welcome back{user.fullName ? `, ${user.fullName}` : ""}.</p>
          </div>
          <Link href="/start">
            <Button className="shadow-lg shadow-primary/20">
              <Plus className="w-4 h-4 mr-2" /> New Campaign
            </Button>
          </Link>
        </div>

        <Tabs defaultValue="campaigns" className="space-y-8">
          <TabsList className="bg-muted/50 p-1 rounded-xl">
            <TabsTrigger value="campaigns" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm px-6">
              <LayoutDashboard className="w-4 h-4 mr-2" /> My Campaigns
            </TabsTrigger>
            <TabsTrigger value="account" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm px-6">
              <User className="w-4 h-4 mr-2" /> Account
            </TabsTrigger>
          </TabsList>

          {/* Campaigns tab */}
          <TabsContent value="campaigns">
            {campaignsLoading ? (
              <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : myCampaigns.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                    <LayoutDashboard className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">No campaigns yet</h3>
                  <p className="text-muted-foreground max-w-sm mb-6">Create your first campaign and start raising funds from your community.</p>
                  <Link href="/start"><Button>Create your first campaign</Button></Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {myCampaigns.map(campaign => (
                  <CampaignRow
                    key={campaign.id}
                    campaign={campaign}
                    onSubmit={() => submitMutation.mutate(campaign.id)}
                    isSubmitting={submitMutation.isPending}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Account tab */}
          <TabsContent value="account">
            <AccountDetails user={user} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function CampaignRow({ campaign, onSubmit, isSubmitting }: { campaign: Campaign; onSubmit: () => void; isSubmitting: boolean }) {
  const status = STATUS_CONFIG[campaign.status] || STATUS_CONFIG.draft;
  const StatusIcon = status.icon;
  const pct = Math.min(100, Math.round((campaign.currentAmount / campaign.goalAmount) * 100));

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex gap-4 items-start" data-testid={`card-campaign-${campaign.id}`}>
      <div className="w-20 h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
        {campaign.imageUrl
          ? <img src={campaign.imageUrl} alt={campaign.title} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center text-gray-300"><LayoutDashboard className="w-6 h-6" /></div>}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h3 className="font-semibold text-gray-900 text-base">{campaign.title}</h3>
          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{campaign.category}</span>
          <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${status.color}`}>
            <StatusIcon className="w-3 h-3" /> {status.label}
          </span>
        </div>
        <p className="text-sm text-gray-500 mb-2 line-clamp-1">{campaign.description}</p>
        <div className="flex items-center gap-3 text-sm">
          <div className="w-32 bg-gray-100 rounded-full h-1.5">
            <div className="bg-violet-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-gray-500 text-xs">€{campaign.currentAmount.toLocaleString()} / €{campaign.goalAmount.toLocaleString()}</span>
        </div>
      </div>
      <div className="flex gap-2 flex-shrink-0 flex-wrap justify-end">
        {campaign.status === "draft" && (
          <Button size="sm" onClick={onSubmit} disabled={isSubmitting}
            className="bg-violet-600 hover:bg-violet-700 text-white" data-testid={`button-submit-${campaign.id}`}>
            <Send className="w-3.5 h-3.5 mr-1" /> Submit for Review
          </Button>
        )}
        {campaign.status === "approved" && (
          <Link href={`/project/${campaign.id}`}>
            <Button size="sm" variant="outline" className="gap-1" data-testid={`button-view-${campaign.id}`}>
              <Globe className="w-3.5 h-3.5" /> View Live
            </Button>
          </Link>
        )}
        <Link href={`/project/${campaign.id}`}>
          <Button size="sm" variant="outline" data-testid={`button-preview-${campaign.id}`}>
            <Eye className="w-3.5 h-3.5 mr-1" /> Preview
          </Button>
        </Link>
        <Link href={`/start?edit=${campaign.id}`}>
          <Button size="sm" variant="outline" data-testid={`button-edit-${campaign.id}`}>
            <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
          </Button>
        </Link>
      </div>
    </div>
  );
}

function AccountDetails({ user }: { user: any }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    fullName: user.fullName || "",
    brandName: user.brandName || "",
    country: user.country || "",
    instagram: user.instagram || "",
    tiktok: user.tiktok || "",
    website: user.website || "",
  });

  const mutation = useMutation({
    mutationFn: () => apiRequest("PATCH", "/api/user/onboarding", { ...form, launchReady: user.launchReady }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: "Account updated" });
    },
    onError: () => toast({ title: "Could not save changes", variant: "destructive" }),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <Card className="border-gray-200">
        <CardHeader><CardTitle className="text-lg">Account Details</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5 col-span-2">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Email</Label>
              <p className="text-sm text-gray-900 bg-gray-50 rounded-lg px-3 py-2 border border-gray-200">{user.email || "—"}</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Full Name</Label>
              <Input value={form.fullName} onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} placeholder="Jane Smith" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Brand / Project Name</Label>
              <Input value={form.brandName} onChange={e => setForm(f => ({ ...f, brandName: e.target.value }))} placeholder="My Brand" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Country</Label>
              <Input value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} placeholder="Ireland" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Website</Label>
              <Input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} placeholder="yoursite.com" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Instagram</Label>
              <Input value={form.instagram} onChange={e => setForm(f => ({ ...f, instagram: e.target.value }))} placeholder="instagram.com/yourbrand" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">TikTok</Label>
              <Input value={form.tiktok} onChange={e => setForm(f => ({ ...f, tiktok: e.target.value }))} placeholder="tiktok.com/@yourbrand" />
            </div>
          </div>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="mt-2">
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Save Changes
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
