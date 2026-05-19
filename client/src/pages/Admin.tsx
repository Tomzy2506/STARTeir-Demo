import { useState, useRef } from "react";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Trash2, ImageIcon, LogOut, Upload, Link } from "lucide-react";

const CATEGORIES = ["Clothing", "Technology", "Design", "Games", "Art", "Music", "Film"];

type EditForm = {
  title: string;
  category: string;
  description: string;
  goalAmount: string;
  imageUrl: string;
  transparencyInfo: string;
};

export default function Admin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: user } = useQuery<any>({ queryKey: ["/api/user"] });
  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns", user?.id],
    queryFn: () => fetch(`/api/campaigns?creatorId=${user.id}`).then(r => r.json()),
    enabled: !!user,
  });

  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [form, setForm] = useState<EditForm>({
    title: "", category: "", description: "", goalAmount: "", imageUrl: "", transparencyInfo: ""
  });
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [isUploading, setIsUploading] = useState(false);

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Campaign> }) =>
      apiRequest("PATCH", `/api/admin/campaigns/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setEditingCampaign(null);
      toast({ title: "Campaign updated", description: "Your changes have been saved." });
    },
    onError: () => toast({ title: "Error", description: "Could not save changes.", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/admin/campaigns/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setDeletingId(null);
      toast({ title: "Campaign deleted", description: "The campaign has been removed." });
    },
    onError: () => toast({ title: "Error", description: "Could not delete campaign.", variant: "destructive" }),
  });

  const logoutMutation = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/logout"),
    onSuccess: () => setLocation("/"),
  });

  function openEdit(campaign: Campaign) {
    setEditingCampaign(campaign);
    setImageTab("upload");
    setForm({
      title: campaign.title,
      category: campaign.category,
      description: campaign.description,
      goalAmount: String(campaign.goalAmount),
      imageUrl: campaign.imageUrl ?? "",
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
      if (!res.ok) throw new Error("Upload failed");
      const { url } = await res.json();
      setForm(f => ({ ...f, imageUrl: url }));
      toast({ title: "Image uploaded", description: "Your image is ready." });
    } catch {
      toast({ title: "Upload failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  }

  function handleSave() {
    if (!editingCampaign) return;
    updateMutation.mutate({
      id: editingCampaign.id,
      data: {
        title: form.title,
        category: form.category,
        description: form.description,
        goalAmount: Number(form.goalAmount),
        imageUrl: form.imageUrl || undefined,
        transparencyInfo: form.transparencyInfo || undefined,
      },
    });
  }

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

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">STARTeir Admin</h1>
          <p className="text-sm text-gray-500">Logged in as <span className="font-medium">{user.username}</span></p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setLocation("/")} data-testid="button-view-site">
            View Site
          </Button>
          <Button variant="ghost" onClick={() => logoutMutation.mutate()} data-testid="button-logout">
            <LogOut className="w-4 h-4 mr-2" /> Log out
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-800">Campaigns</h2>
          <Button onClick={() => setLocation("/start")} data-testid="button-new-campaign">
            + New Campaign
          </Button>
        </div>

        {isLoading ? (
          <div className="grid gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="text-center py-16 text-gray-500">No campaigns yet.</div>
        ) : (
          <div className="grid gap-4">
            {campaigns.map(campaign => {
              const pct = Math.min(100, Math.round((campaign.currentAmount / campaign.goalAmount) * 100));
              return (
                <div
                  key={campaign.id}
                  className="bg-white rounded-xl border border-gray-200 p-5 flex gap-4 items-start shadow-sm"
                  data-testid={`card-campaign-${campaign.id}`}
                >
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                    {campaign.imageUrl ? (
                      <img src={campaign.imageUrl} alt={campaign.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-gray-900 text-lg leading-tight" data-testid={`text-title-${campaign.id}`}>
                        {campaign.title}
                      </h3>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                        {campaign.category}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 mb-2 line-clamp-1">{campaign.description}</p>
                    <div className="flex items-center gap-3 text-sm">
                      <div className="w-40 bg-gray-100 rounded-full h-1.5">
                        <div className="bg-violet-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-gray-600">
                        €{campaign.currentAmount.toLocaleString()} / €{campaign.goalAmount.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 flex-shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(campaign)}
                      data-testid={`button-edit-${campaign.id}`}
                    >
                      <Pencil className="w-4 h-4 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => setDeletingId(campaign.id)}
                      data-testid={`button-delete-${campaign.id}`}
                    >
                      <Trash2 className="w-4 h-4 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Edit Dialog */}
      <Dialog open={!!editingCampaign} onOpenChange={open => !open && setEditingCampaign(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Campaign</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="admin-title">Campaign Name</Label>
              <Input
                id="admin-title"
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                data-testid="input-title"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="admin-category">Category</Label>
              <select
                id="admin-category"
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="select-category"
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="admin-description">Description</Label>
              <Textarea
                id="admin-description"
                rows={4}
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                data-testid="input-description"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="admin-goal">Funding Goal (€)</Label>
              <Input
                id="admin-goal"
                type="number"
                min="1"
                value={form.goalAmount}
                onChange={e => setForm(f => ({ ...f, goalAmount: e.target.value }))}
                data-testid="input-goal"
              />
            </div>

            {/* Image Section */}
            <div className="grid gap-2">
              <Label>Campaign Image</Label>

              {/* Tab switcher */}
              <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setImageTab("upload")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium transition-colors ${
                    imageTab === "upload"
                      ? "bg-violet-600 text-white"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                  data-testid="tab-upload"
                >
                  <Upload className="w-4 h-4" /> Upload from computer
                </button>
                <button
                  type="button"
                  onClick={() => setImageTab("url")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium transition-colors ${
                    imageTab === "url"
                      ? "bg-violet-600 text-white"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                  data-testid="tab-url"
                >
                  <Link className="w-4 h-4" /> Use a web link
                </button>
              </div>

              {imageTab === "upload" ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                    data-testid="input-file"
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors"
                    data-testid="dropzone-image"
                  >
                    {isUploading ? (
                      <p className="text-sm text-violet-600 font-medium">Uploading...</p>
                    ) : form.imageUrl && !form.imageUrl.startsWith("http") ? (
                      <p className="text-sm text-green-600 font-medium">Image uploaded successfully</p>
                    ) : (
                      <>
                        <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600 font-medium">Click to choose a photo</p>
                        <p className="text-xs text-gray-400 mt-1">JPG, PNG, GIF, WebP up to 10MB</p>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <Input
                    placeholder="https://example.com/image.jpg"
                    value={form.imageUrl.startsWith("/uploads/") ? "" : form.imageUrl}
                    onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
                    data-testid="input-image-url"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Paste a direct image link (not a Google Drive or Dropbox page link — use a direct .jpg/.png URL).
                  </p>
                </div>
              )}

              {/* Image preview */}
              {form.imageUrl && (
                <div className="relative">
                  <img
                    src={form.imageUrl}
                    alt="Preview"
                    className="w-full h-44 object-cover rounded-lg"
                    onError={e => (e.currentTarget.style.display = "none")}
                    onLoad={e => (e.currentTarget.style.display = "block")}
                  />
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, imageUrl: "" }))}
                    className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded hover:bg-black/70"
                    data-testid="button-remove-image"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="admin-transparency">Transparency / About (optional)</Label>
              <Textarea
                id="admin-transparency"
                rows={3}
                placeholder="Tell backers how funds will be used..."
                value={form.transparencyInfo}
                onChange={e => setForm(f => ({ ...f, transparencyInfo: e.target.value }))}
                data-testid="input-transparency"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingCampaign(null)} data-testid="button-cancel-edit">
              Cancel
            </Button>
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
            <AlertDialogDescription>
              This will permanently remove the campaign and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deletingId !== null && deleteMutation.mutate(deletingId)}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
