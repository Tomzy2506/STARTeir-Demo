import { useState, useRef } from "react";
import { usePageMeta } from "@/lib/usePageMeta";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import type { Campaign } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Trash2, ImageIcon, LogOut, Upload, Link, CheckCircle, XCircle, Clock, Download } from "lucide-react";

const CATEGORIES = ["Clothing", "Technology", "Design", "Games", "Art", "Music", "Film"];

type EditForm = {
  title: string; category: string; description: string;
  goalAmount: string; imageUrl: string; transparencyInfo: string;
};

const STATUS_STYLES: Record<string, string> = {
  pending:  "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

const STATUS_ICONS: Record<string, any> = {
  pending:  <Clock className="w-3 h-3" />,
  approved: <CheckCircle className="w-3 h-3" />,
  rejected: <XCircle className="w-3 h-3" />,
};

export default function Admin() {
  usePageMeta("Admin Panel", "STARTeir platform administration — review and approve campaigns.");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: user, isLoading: userLoading } = useQuery<any>({ queryKey: ["/api/user"] });

  // Super-admin sees all campaigns; regular users see only their own
  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/admin/campaigns", user?.id, user?.isAdmin],
    queryFn: () =>
      user?.isAdmin
        ? fetch("/api/admin/campaigns").then(r => r.json())
        : fetch(`/api/campaigns?creatorId=${user.id}`).then(r => r.json()),
    enabled: !!user,
  });

  const pendingCampaigns = campaigns.filter(c => c.status === "pending");
  const otherCampaigns = campaigns.filter(c => c.status !== "pending");

  const [tab, setTab] = useState<"pending" | "all">("pending");
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [form, setForm] = useState<EditForm>({
    title: "", category: "", description: "", goalAmount: "", imageUrl: "", transparencyInfo: ""
  });
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [isUploading, setIsUploading] = useState(false);

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) =>
      apiRequest("PATCH", `/api/admin/campaigns/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
    },
    onError: () => toast({ title: "Error", description: "Could not update status.", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Campaign> }) =>
      apiRequest("PATCH", `/api/admin/campaigns/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setEditingCampaign(null);
      toast({ title: "Campaign updated", description: "Your changes have been saved." });
    },
    onError: () => toast({ title: "Error", description: "Could not save changes.", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/campaigns/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setDeletingId(null);
      toast({ title: "Campaign deleted" });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/logout"),
    onSuccess: () => setLocation("/"),
  });

  function openEdit(campaign: Campaign) {
    setEditingCampaign(campaign);
    setImageTab("upload");
    setForm({
      title: campaign.title, category: campaign.category, description: campaign.description,
      goalAmount: String(campaign.goalAmount), imageUrl: campaign.imageUrl ?? "",
      transparencyInfo: campaign.transparencyInfo ?? "",
    });
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error();
      const { url } = await res.json();
      setForm(f => ({ ...f, imageUrl: url }));
      toast({ title: "Image uploaded" });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  }

  function handleSave() {
    if (!editingCampaign) return;
    updateMutation.mutate({
      id: editingCampaign.id,
      data: {
        title: form.title, category: form.category, description: form.description,
        goalAmount: Number(form.goalAmount),
        imageUrl: form.imageUrl || undefined,
        transparencyInfo: form.transparencyInfo || undefined,
      },
    });
  }

  if (userLoading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-gray-400">Loading...</div></div>;

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600 mb-4">You need to be logged in to access the admin panel.</p>
          <Button onClick={() => setLocation("/login")} data-testid="button-login">Go to Login</Button>
        </div>
      </div>
    );
  }

  const displayedCampaigns = user?.isAdmin
    ? (tab === "pending" ? pendingCampaigns : otherCampaigns)
    : campaigns;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">STARTeir Admin</h1>
          <p className="text-sm text-gray-500">
            {user.isAdmin ? "Platform Administrator" : `Logged in as `}
            {!user.isAdmin && <span className="font-medium">{user.username}</span>}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setLocation("/")} data-testid="button-view-site">View Site</Button>
          <Button variant="ghost" onClick={() => logoutMutation.mutate()} data-testid="button-logout">
            <LogOut className="w-4 h-4 mr-2" /> Log out
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">

        {/* Admin tabs — only for super-admin */}
        {user?.isAdmin ? (
          <>
            <div className="flex items-center gap-4 mb-6">
              <button
                onClick={() => setTab("pending")}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${tab === "pending" ? "bg-violet-600 text-white" : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"}`}
                data-testid="tab-pending"
              >
                Pending Approval
                {pendingCampaigns.length > 0 && (
                  <span className="ml-2 bg-yellow-400 text-yellow-900 text-xs font-bold px-1.5 py-0.5 rounded-full">
                    {pendingCampaigns.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setTab("all")}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${tab === "all" ? "bg-violet-600 text-white" : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"}`}
                data-testid="tab-all"
              >
                Approved / Rejected
              </button>
            </div>

            {isLoading ? (
              <div className="grid gap-4">{[1,2,3].map(i => <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />)}</div>
            ) : displayedCampaigns.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                {tab === "pending" ? "No campaigns waiting for approval." : "No approved or rejected campaigns yet."}
              </div>
            ) : (
              <div className="grid gap-4">
                {displayedCampaigns.map(campaign => (
                  <CampaignRow
                    key={campaign.id}
                    campaign={campaign}
                    isAdmin={true}
                    onEdit={openEdit}
                    onDelete={id => setDeletingId(id)}
                    onApprove={id => statusMutation.mutate({ id, status: "approved" })}
                    onReject={id => statusMutation.mutate({ id, status: "rejected" })}
                    isPending={statusMutation.isPending}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-800">My Campaigns</h2>
              <Button onClick={() => setLocation("/start")} data-testid="button-new-campaign">+ New Campaign</Button>
            </div>
            {isLoading ? (
              <div className="grid gap-4">{[1,2].map(i => <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />)}</div>
            ) : campaigns.length === 0 ? (
              <div className="text-center py-16 text-gray-400">You haven't submitted any campaigns yet.</div>
            ) : (
              <div className="grid gap-4">
                {campaigns.map(campaign => (
                  <CampaignRow
                    key={campaign.id}
                    campaign={campaign}
                    isAdmin={false}
                    onEdit={openEdit}
                    onDelete={id => setDeletingId(id)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Edit Dialog */}
      <Dialog open={!!editingCampaign} onOpenChange={open => !open && setEditingCampaign(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Campaign</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Campaign Name</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} data-testid="input-title" />
            </div>
            <div className="grid gap-1.5">
              <Label>Category</Label>
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" data-testid="select-category">
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label>Description</Label>
              <Textarea rows={4} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} data-testid="input-description" />
            </div>
            <div className="grid gap-1.5">
              <Label>Funding Goal (€)</Label>
              <Input type="number" min="1" value={form.goalAmount} onChange={e => setForm(f => ({ ...f, goalAmount: e.target.value }))} data-testid="input-goal" />
            </div>
            <div className="grid gap-2">
              <Label>Campaign Image</Label>
              <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                <button type="button" onClick={() => setImageTab("upload")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium ${imageTab === "upload" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                  data-testid="tab-upload">
                  <Upload className="w-4 h-4" /> Upload from computer
                </button>
                <button type="button" onClick={() => setImageTab("url")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium ${imageTab === "url" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                  data-testid="tab-url">
                  <Link className="w-4 h-4" /> Use a web link
                </button>
              </div>
              {imageTab === "upload" ? (
                <div>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                  <div onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
                    {isUploading ? <p className="text-sm text-violet-600 font-medium">Uploading...</p> : (
                      <><Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" /><p className="text-sm text-gray-600 font-medium">Click to choose a photo</p><p className="text-xs text-gray-400 mt-1">JPG, PNG, GIF, WebP up to 10MB</p></>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <Input placeholder="https://example.com/image.jpg"
                    value={form.imageUrl.startsWith("/uploads/") ? "" : form.imageUrl}
                    onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))} data-testid="input-image-url" />
                  <p className="text-xs text-gray-500 mt-1">Paste a direct image link (must end in .jpg, .png, etc.)</p>
                </div>
              )}
              {form.imageUrl && (
                <div className="relative">
                  <img src={form.imageUrl} alt="Preview" className="w-full h-44 object-cover rounded-lg"
                    onError={e => (e.currentTarget.style.display = "none")} />
                  <button type="button" onClick={() => setForm(f => ({ ...f, imageUrl: "" }))}
                    className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded hover:bg-black/70">Remove</button>
                </div>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>Transparency / About (optional)</Label>
              <Textarea rows={3} placeholder="Tell backers how funds will be used..."
                value={form.transparencyInfo} onChange={e => setForm(f => ({ ...f, transparencyInfo: e.target.value }))} data-testid="input-transparency" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingCampaign(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={updateMutation.isPending || isUploading} data-testid="button-save-edit">
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deletingId !== null} onOpenChange={open => !open && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this campaign?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the campaign and cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700"
              onClick={() => deletingId !== null && deleteMutation.mutate(deletingId)}>
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CampaignRow({
  campaign, isAdmin, onEdit, onDelete, onApprove, onReject, isPending
}: {
  campaign: Campaign;
  isAdmin: boolean;
  onEdit: (c: Campaign) => void;
  onDelete: (id: number) => void;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  isPending?: boolean;
}) {
  const pct = Math.min(100, Math.round((campaign.currentAmount / campaign.goalAmount) * 100));
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 flex gap-4 items-start shadow-sm" data-testid={`card-campaign-${campaign.id}`}>
      <div className="w-20 h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
        {campaign.imageUrl
          ? <img src={campaign.imageUrl} alt={campaign.title} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center text-gray-400"><ImageIcon className="w-6 h-6" /></div>}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h3 className="font-semibold text-gray-900 text-lg leading-tight">{campaign.title}</h3>
          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{campaign.category}</span>
          <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[campaign.status] ?? STATUS_STYLES.pending}`}>
            {STATUS_ICONS[campaign.status]} {campaign.status.charAt(0).toUpperCase() + campaign.status.slice(1)}
          </span>
        </div>
        <p className="text-sm text-gray-500 mb-2 line-clamp-1">{campaign.description}</p>
        <div className="flex items-center gap-3 text-sm">
          <div className="w-40 bg-gray-100 rounded-full h-1.5">
            <div className="bg-violet-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-gray-600">€{campaign.currentAmount.toLocaleString()} / €{campaign.goalAmount.toLocaleString()}</span>
        </div>
      </div>
      <div className="flex gap-2 flex-shrink-0 flex-wrap justify-end">
        {isAdmin && campaign.status === "pending" && (
          <>
            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => onApprove?.(campaign.id)} disabled={isPending} data-testid={`button-approve-${campaign.id}`}>
              <CheckCircle className="w-4 h-4 mr-1" /> Approve
            </Button>
            <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => onReject?.(campaign.id)} disabled={isPending} data-testid={`button-reject-${campaign.id}`}>
              <XCircle className="w-4 h-4 mr-1" /> Reject
            </Button>
          </>
        )}
        {isAdmin && (
          <a href={`/api/admin/campaigns/${campaign.id}/export`} download
            data-testid={`button-export-${campaign.id}`}>
            <Button variant="outline" size="sm" className="text-violet-700 border-violet-200 hover:bg-violet-50">
              <Download className="w-4 h-4 mr-1" /> Export
            </Button>
          </a>
        )}
        <Button variant="outline" size="sm" onClick={() => onEdit(campaign)} data-testid={`button-edit-${campaign.id}`}>
          <Pencil className="w-4 h-4 mr-1" /> Edit
        </Button>
        <Button variant="outline" size="sm" className="text-red-600 border-red-200 hover:bg-red-50"
          onClick={() => onDelete(campaign.id)} data-testid={`button-delete-${campaign.id}`}>
          <Trash2 className="w-4 h-4 mr-1" /> Delete
        </Button>
      </div>
    </div>
  );
}
