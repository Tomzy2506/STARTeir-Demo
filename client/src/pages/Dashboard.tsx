import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { usePageMeta } from "@/lib/usePageMeta";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link } from "wouter";
import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Loader2, Plus, LayoutDashboard, User, Eye, Pencil, Send, Clock, CheckCircle2,
  XCircle, FileText, Globe, Bell, Users, Download, MessageSquare, ChevronDown, ChevronUp, X
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { Campaign } from "@shared/schema";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  draft:     { label: "Draft",          color: "bg-gray-100 text-gray-700",    icon: FileText },
  pending:   { label: "Under Review",   color: "bg-yellow-100 text-yellow-800", icon: Clock },
  approved:  { label: "Live",           color: "bg-green-100 text-green-800",   icon: CheckCircle2 },
  rejected:  { label: "Not Approved",  color: "bg-red-100 text-red-800",       icon: XCircle },
  completed: { label: "Completed",      color: "bg-blue-100 text-blue-800",     icon: CheckCircle2 },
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
              <div className="space-y-5">
                {myCampaigns.map(campaign => (
                  <CampaignCard
                    key={campaign.id}
                    campaign={campaign}
                    userId={user.id}
                    onSubmit={() => submitMutation.mutate(campaign.id)}
                    isSubmitting={submitMutation.isPending}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="account">
            <AccountDetails user={user} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function CampaignCard({
  campaign, userId, onSubmit, isSubmitting
}: {
  campaign: Campaign; userId: number; onSubmit: () => void; isSubmitting: boolean
}) {
  const status = STATUS_CONFIG[campaign.status] || STATUS_CONFIG.draft;
  const StatusIcon = status.icon;
  const pct = Math.min(100, Math.round((campaign.currentAmount / campaign.goalAmount) * 100));
  const [showFollowers, setShowFollowers] = useState(false);
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: followers = [], isLoading: followersLoading } = useQuery<string[]>({
    queryKey: ["/api/campaigns", campaign.id, "followers"],
    queryFn: () => fetch(`/api/campaigns/${campaign.id}/followers`).then(r => r.json()),
    enabled: showFollowers,
  });

  const postUpdateMutation = useMutation({
    mutationFn: (data: { title: string; body: string }) =>
      apiRequest("POST", `/api/campaigns/${campaign.id}/updates`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns", campaign.id, "updates"] });
      setShowUpdateForm(false);
      toast({ title: "Update posted!", description: "Supporters can now see your update on the campaign page." });
    },
    onError: () => toast({ title: "Could not post update", variant: "destructive" }),
  });

  function downloadFollowersCSV() {
    if (!followers.length) return;
    const csv = "Email\n" + followers.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${campaign.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_followers.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden" data-testid={`card-campaign-${campaign.id}`}>
      {/* Main row */}
      <div className="p-5 flex gap-4 items-start">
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

      {/* Action bar */}
      <div className="border-t border-gray-100 px-5 py-2.5 flex gap-2 bg-gray-50/50 flex-wrap">
        <Button size="sm" variant="ghost" className="h-8 text-xs gap-1.5 text-gray-600 hover:text-violet-700"
          onClick={() => { setShowUpdateForm(v => !v); setShowFollowers(false); }}
          data-testid={`button-post-update-${campaign.id}`}>
          <MessageSquare className="w-3.5 h-3.5" />
          Post an Update
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs gap-1.5 text-gray-600 hover:text-violet-700"
          onClick={() => { setShowFollowers(v => !v); setShowUpdateForm(false); }}
          data-testid={`button-show-followers-${campaign.id}`}>
          <Users className="w-3.5 h-3.5" />
          Followers
          {showFollowers ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </Button>
      </div>

      {/* Post Update form */}
      {showUpdateForm && (
        <PostUpdateForm
          onSubmit={data => postUpdateMutation.mutate(data)}
          isPending={postUpdateMutation.isPending}
          onClose={() => setShowUpdateForm(false)}
        />
      )}

      {/* Followers panel */}
      {showFollowers && (
        <div className="border-t border-gray-100 p-5 bg-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary" />
              <h4 className="font-semibold text-sm">Campaign Followers</h4>
            </div>
            <div className="flex gap-2">
              {followers.length > 0 && (
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={downloadFollowersCSV}
                  data-testid={`button-export-followers-${campaign.id}`}>
                  <Download className="w-3 h-3" /> Export CSV
                </Button>
              )}
              <button onClick={() => setShowFollowers(false)} className="text-gray-400 hover:text-gray-600 p-0.5 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {followersLoading ? (
            <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
          ) : followers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No followers yet. Share your campaign to get subscribers.</p>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {followers.map(email => (
                <div key={email} className="flex items-center gap-2 text-sm py-1 px-2 rounded hover:bg-gray-50">
                  <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="text-[10px] text-primary font-bold">{email[0].toUpperCase()}</span>
                  </div>
                  <span className="text-gray-700">{email}</span>
                </div>
              ))}
              <p className="text-xs text-muted-foreground pt-2">{followers.length} subscriber{followers.length !== 1 ? "s" : ""}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PostUpdateForm({
  onSubmit, isPending, onClose
}: {
  onSubmit: (data: { title: string; body: string }) => void;
  isPending: boolean;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  return (
    <div className="border-t border-gray-100 p-5 bg-white space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" /> Post a Campaign Update
        </h4>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-0.5 rounded">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Update Title</Label>
        <Input
          placeholder="e.g. We hit 50% — thank you!"
          value={title}
          onChange={e => setTitle(e.target.value)}
          data-testid="input-update-title"
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Message</Label>
        <Textarea
          placeholder="Share what's happening with your project, progress made, or news for your supporters..."
          rows={4}
          className="resize-none text-sm"
          value={body}
          onChange={e => setBody(e.target.value)}
          data-testid="input-update-body"
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>Cancel</Button>
        <Button size="sm" onClick={() => onSubmit({ title, body })}
          disabled={isPending || !title.trim() || !body.trim()}
          data-testid="button-submit-update">
          {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />}
          Post Update
        </Button>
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
