import { useState, useRef, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, useSearch } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Upload, Link, Plus, Trash2, Gift, ImageIcon, ShieldCheck, Info, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import type { Reward, Campaign } from "@shared/schema";

const CATEGORIES = ["Clothing", "Technology", "Art", "Film", "Games", "Music", "Design", "Food & Drink", "Fashion", "Other"];

type RewardDraft = Reward & { _imageTab: "upload" | "url"; _uploading: boolean };
function emptyReward(): RewardDraft {
  return { title: "", description: "", stripeLink: "", imageUrl: "", _imageTab: "upload", _uploading: false };
}

type TimelineDraft = { title: string; date: string; description: string };
function emptyTimelineItem(): TimelineDraft { return { title: "", date: "", description: "" }; }

export default function StartCampaign() {
  const search = useSearch();
  const searchParams = new URLSearchParams(search);
  const editId = searchParams.get("edit") ? Number(searchParams.get("edit")) : null;
  const isEditing = !!editId;

  usePageMeta(
    isEditing ? "Edit Campaign" : "Start a Campaign",
    isEditing
      ? "Update your STARTeir campaign details."
      : "Launch your crowdfunding campaign on STARTeir. Tell your story, set your goal, and connect with supporters."
  );

  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    title: "", category: "", description: "", fullStory: "",
    goalAmount: "", imageUrl: "", imageFit: "cover", transparencyInfo: "",
    deliveryDate: "", refundPolicy: "", endDate: "", termsAccepted: false,
  });
  const [timeline, setTimeline] = useState<TimelineDraft[]>([]);
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [isUploading, setIsUploading] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [rewards, setRewards] = useState<RewardDraft[]>([]);
  const [submitMode, setSubmitMode] = useState<"draft" | "pending">("pending");
  const [populated, setPopulated] = useState(false);
  const mainFileRef = useRef<HTMLInputElement>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const rewardFileRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!authLoading && !user) setLocation("/login");
  }, [authLoading, user]);

  // Load existing campaign if editing
  const { data: existingCampaign } = useQuery<Campaign>({
    queryKey: ["/api/campaigns", editId],
    queryFn: () => fetch(`/api/campaigns/${editId}`).then(r => r.json()),
    enabled: !!editId,
  });

  // Pre-populate form when existing campaign loads
  useEffect(() => {
    if (existingCampaign && !populated) {
      setForm({
        title: existingCampaign.title || "",
        category: existingCampaign.category || "",
        description: existingCampaign.description || "",
        fullStory: existingCampaign.fullStory || "",
        goalAmount: existingCampaign.goalAmount ? String(existingCampaign.goalAmount) : "",
        imageUrl: existingCampaign.imageUrl || "",
        imageFit: (existingCampaign as any).imageFit || "cover",
        transparencyInfo: existingCampaign.transparencyInfo || "",
        deliveryDate: existingCampaign.deliveryDate || "",
        refundPolicy: existingCampaign.refundPolicy || "",
        endDate: (existingCampaign as any).endDate || "",
        termsAccepted: true,
      });
      const existingRewards: RewardDraft[] = ((existingCampaign.rewards ?? []) as Reward[]).map(r => ({
        ...r,
        _imageTab: "url" as const,
        _uploading: false,
      }));
      setRewards(existingRewards);
      if (existingCampaign.imageUrl) setImageTab("url");
      if ((existingCampaign as any).galleryImages?.length) setGalleryImages((existingCampaign as any).galleryImages);
      if ((existingCampaign as any).timeline?.length) setTimeline((existingCampaign as any).timeline);
      setPopulated(true);
    }
  }, [existingCampaign, populated]);

  const createMutation = useMutation({
    mutationFn: async (status: "draft" | "pending") => {
      const cleanRewards = rewards.filter(r => r.title.trim()).map(({ title, description, stripeLink, imageUrl }) => ({ title, description, stripeLink, imageUrl }));
      const cleanTimeline = timeline.filter(t => t.title.trim()).map(({ title, date, description }) => ({ title, date, description }));
      const payload = {
        title: form.title, category: form.category, description: form.description,
        fullStory: form.fullStory || undefined, goalAmount: Number(form.goalAmount),
        imageUrl: form.imageUrl || undefined, imageFit: form.imageFit,
        transparencyInfo: form.transparencyInfo || undefined,
        deliveryDate: form.deliveryDate || undefined, refundPolicy: form.refundPolicy || undefined,
        endDate: form.endDate || undefined,
        rewards: cleanRewards.length ? cleanRewards : undefined,
        galleryImages: galleryImages.length ? galleryImages : undefined,
        timeline: cleanTimeline.length ? cleanTimeline : undefined,
        status,
      };
      if (isEditing) {
        return apiRequest("PATCH", `/api/campaigns/${editId}`, payload);
      }
      return apiRequest("POST", "/api/campaigns", { ...payload, creatorId: user!.id });
    },
    onSuccess: (_res: any, status) => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      if (isEditing) {
        toast({ title: "Campaign updated", description: "Your changes have been saved." });
      } else {
        if (status === "draft") {
          toast({ title: "Draft saved", description: "You can submit it for review from your dashboard." });
        } else {
          toast({ title: "Submitted for review!", description: "We'll review your campaign and notify you when it's approved." });
        }
      }
      setLocation("/dashboard");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message || "Something went wrong", variant: "destructive" }),
  });

  async function uploadImage(file: File): Promise<string> {
    const fd = new FormData();
    fd.append("image", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) throw new Error("Upload failed");
    return (await res.json()).url;
  }

  async function handleMainFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    setIsUploading(true);
    try { const url = await uploadImage(file); setForm(f => ({ ...f, imageUrl: url })); toast({ title: "Image uploaded" }); }
    catch { toast({ title: "Upload failed", variant: "destructive" }); }
    finally { setIsUploading(false); }
  }

  async function handleGalleryFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []); if (!files.length) return;
    setGalleryUploading(true);
    try {
      const urls = await Promise.all(files.map(uploadImage));
      setGalleryImages(prev => [...prev, ...urls]);
      toast({ title: `${urls.length} photo${urls.length > 1 ? "s" : ""} added` });
    } catch { toast({ title: "Upload failed", variant: "destructive" }); }
    finally { setGalleryUploading(false); if (galleryFileRef.current) galleryFileRef.current.value = ""; }
  }

  async function handleRewardFile(idx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    setRewards(p => p.map((r, i) => i === idx ? { ...r, _uploading: true } : r));
    try {
      const url = await uploadImage(file);
      setRewards(p => p.map((r, i) => i === idx ? { ...r, imageUrl: url, _uploading: false } : r));
    } catch {
      setRewards(p => p.map((r, i) => i === idx ? { ...r, _uploading: false } : r));
      toast({ title: "Upload failed", variant: "destructive" });
    }
  }

  const canSubmit = form.title && form.category && form.description && form.goalAmount && form.termsAccepted;

  if (isEditing && !populated && !existingCampaign) {
    return (
      <div className="min-h-screen bg-muted/20">
        <Navbar />
        <div className="flex justify-center items-center py-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-display font-bold mb-3">
              {isEditing ? "Edit your campaign" : "Launch your campaign"}
            </h1>
            <p className="text-muted-foreground text-lg">
              {isEditing ? "Update your campaign details below." : "Tell your story and bring your project to life."}
            </p>
          </div>

          {/* Pilot notice */}
          {!isEditing && (
            <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-800">STARTeir Pilot Platform</p>
                <p className="text-sm text-blue-700 mt-0.5">Payments are processed securely through Stripe. Your project will be reviewed before going live.</p>
              </div>
            </div>
          )}

          <div className="space-y-8">
            {/* 1. Basic details */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">1. Project Details</h2>
                <p className="text-sm text-muted-foreground">The basics of your campaign.</p>
              </div>
              <CardContent className="p-8 space-y-6">
                <div className="space-y-2">
                  <Label>Campaign Title <span className="text-red-500">*</span></Label>
                  <Input placeholder="My Awesome Project" className="h-12 text-lg"
                    value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} data-testid="input-title" />
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Category <span className="text-red-500">*</span></Label>
                    <Select value={form.category} onValueChange={val => setForm(f => ({ ...f, category: val }))}>
                      <SelectTrigger className="h-12" data-testid="select-category">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Funding Goal (€) <span className="text-red-500">*</span></Label>
                    <Input type="number" className="h-12" placeholder="5000"
                      value={form.goalAmount} onChange={e => setForm(f => ({ ...f, goalAmount: e.target.value }))} data-testid="input-goal" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Short Summary <span className="text-red-500">*</span></Label>
                  <Textarea placeholder="One or two sentences — what is this campaign about?" className="resize-none"
                    rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} data-testid="input-description" />
                </div>
                <div className="space-y-2">
                  <Label>Full Story</Label>
                  <Textarea
                    placeholder={"Tell your full story — you can structure it with sections like:\n\nThe Vision:\n\nWhy This Project Exists:\n\nWhat Funding Supports:\n\nLong-Term Goal:"}
                    className="resize-none min-h-[200px]"
                    value={form.fullStory} onChange={e => setForm(f => ({ ...f, fullStory: e.target.value }))} data-testid="input-full-story" />
                  <p className="text-xs text-muted-foreground">Tip: structure your story with sections like "The Vision", "Why This Project Exists", "What Funding Supports", and "Long-Term Goal".</p>
                </div>
              </CardContent>
            </Card>

            {/* 2. Cover Image */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">2. Cover Image</h2>
                <p className="text-sm text-muted-foreground">A strong image makes a big difference.</p>
              </div>
              <CardContent className="p-8 space-y-4">
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  <button type="button" onClick={() => setImageTab("upload")}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${imageTab === "upload" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                    <Upload className="w-4 h-4" /> Upload photo
                  </button>
                  <button type="button" onClick={() => setImageTab("url")}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${imageTab === "url" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                    <Link className="w-4 h-4" /> Web link
                  </button>
                </div>
                {imageTab === "upload" ? (
                  <>
                    <input ref={mainFileRef} type="file" accept="image/*" className="hidden" onChange={handleMainFile} />
                    <div onClick={() => mainFileRef.current?.click()}
                      className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
                      {isUploading ? <p className="text-violet-600 font-medium">Uploading...</p>
                        : (form.imageUrl?.startsWith("/uploads/") || form.imageUrl?.startsWith("/api/images/")) ? <p className="text-green-600 font-medium">✓ Image uploaded — click to replace</p>
                        : <><Upload className="w-10 h-10 text-gray-300 mx-auto mb-3" /><p className="text-gray-600 font-medium">Click to choose a photo</p><p className="text-sm text-gray-400 mt-1">JPG, PNG, WebP up to 10MB</p></>}
                    </div>
                  </>
                ) : (
                  <Input placeholder="https://example.com/image.jpg" className="h-12"
                    value={form.imageUrl?.startsWith("/uploads/") ? "" : form.imageUrl}
                    onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))} />
                )}
                {form.imageUrl && (
                  <div className="w-full rounded-xl overflow-hidden bg-muted border aspect-[4/3] sm:aspect-[16/9] relative">
                    <img
                      src={form.imageUrl}
                      alt="Preview"
                      className={`absolute inset-0 w-full h-full ${
                        { cover: "object-cover object-center", contain: "object-contain", top: "object-cover object-top", center: "object-cover object-center", bottom: "object-cover object-bottom" }[form.imageFit] ?? "object-cover"
                      }`}
                      onError={e => (e.currentTarget.style.display = "none")}
                    />
                  </div>
                )}

                {/* Image fit controls */}
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">
                    Image fit <span className="text-gray-400 font-normal text-xs">(how the image fills the frame)</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { value: "cover",   label: "Cover" },
                      { value: "contain", label: "Contain" },
                      { value: "top",     label: "Top" },
                      { value: "center",  label: "Center" },
                      { value: "bottom",  label: "Bottom" },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setForm(f => ({ ...f, imageFit: opt.value }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          form.imageFit === opt.value
                            ? "bg-violet-600 text-white border-violet-600"
                            : "bg-white text-gray-600 border-gray-200 hover:border-violet-400 hover:text-violet-600"
                        }`}
                        data-testid={`button-fit-${opt.value}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">Cover fills the frame (may crop edges). Contain shows the full image with padding.</p>
                </div>

                {/* Gallery images */}
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Additional photos <span className="text-gray-400 font-normal">(optional)</span></p>
                    <p className="text-xs text-muted-foreground mt-0.5">Add more photos to show different angles, products, or behind-the-scenes shots. You can select multiple at once.</p>
                  </div>
                  <input ref={galleryFileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryFiles} />
                  {galleryImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {galleryImages.map((url, i) => (
                        <div key={i} className="relative rounded-lg overflow-hidden bg-muted group">
                          <img src={url} alt="" className="w-full h-24 object-cover" />
                          <button type="button"
                            onClick={() => setGalleryImages(p => p.filter((_, j) => j !== i))}
                            className="absolute top-1 right-1 bg-black/60 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                            data-testid={`button-remove-gallery-${i}`}>×</button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button type="button"
                    onClick={() => galleryFileRef.current?.click()}
                    disabled={galleryUploading}
                    className="flex items-center gap-2 text-sm text-violet-600 font-medium hover:text-violet-700 disabled:opacity-50 transition-colors"
                    data-testid="button-add-gallery-photos">
                    <Plus className="w-4 h-4" />
                    {galleryUploading ? "Uploading..." : galleryImages.length > 0 ? "Add more photos" : "Add photos"}
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* 3. Rewards */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold font-display flex items-center gap-2"><Gift className="w-5 h-5 text-primary" /> 3. Rewards</h2>
                    <p className="text-sm text-muted-foreground mt-1">Add one or more reward tiers — each needs a Stripe payment link. You can add as many as you like.</p>
                  </div>
                  <Button type="button" variant="default" size="sm" className="flex-shrink-0 shadow-sm" onClick={() => setRewards(p => [...p, emptyReward()])}>
                    <Plus className="w-4 h-4 mr-1" /> Add Reward
                  </Button>
                </div>
              </div>
              <CardContent className="p-8 space-y-6">
                {rewards.length === 0 ? (
                  <div className="text-center py-8 rounded-xl border-2 border-dashed border-gray-200">
                    <Gift className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 font-medium">No rewards yet</p>
                    <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => setRewards(p => [...p, emptyReward()])}>
                      <Plus className="w-4 h-4 mr-1" /> Add your first reward
                    </Button>
                  </div>
                ) : rewards.map((reward, idx) => (
                  <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50/50 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Reward #{idx + 1}</span>
                      <button type="button" onClick={() => setRewards(p => p.filter((_, i) => i !== idx))}
                        className="text-red-400 hover:text-red-600 p-1 rounded"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase text-gray-500">Reward Name</Label>
                        <Input placeholder="e.g. Early Supporter" value={reward.title}
                          onChange={e => setRewards(p => p.map((r, i) => i === idx ? { ...r, title: e.target.value } : r))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase text-gray-500">Stripe Payment Link</Label>
                        <Input placeholder="https://buy.stripe.com/..." value={reward.stripeLink || ""}
                          onChange={e => setRewards(p => p.map((r, i) => i === idx ? { ...r, stripeLink: e.target.value } : r))} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase text-gray-500">Description</Label>
                      <Textarea placeholder="What do backers get?" rows={2} className="resize-none" value={reward.description}
                        onChange={e => setRewards(p => p.map((r, i) => i === idx ? { ...r, description: e.target.value } : r))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase text-gray-500">Reward Image</Label>
                      <input ref={el => { rewardFileRefs.current[idx] = el; }} type="file" accept="image/*" className="hidden"
                        onChange={e => handleRewardFile(idx, e)} />
                      <div onClick={() => rewardFileRefs.current[idx]?.click()}
                        className="border border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
                        {reward._uploading ? <p className="text-xs text-violet-600">Uploading...</p>
                          : reward.imageUrl ? <p className="text-xs text-green-600">✓ Image set — click to change</p>
                          : <><ImageIcon className="w-5 h-5 text-gray-300 mx-auto mb-1" /><p className="text-xs text-gray-500">Click to upload reward image</p></>}
                      </div>
                      {reward.imageUrl && (
                        <img src={reward.imageUrl} alt="" className="w-full h-28 object-cover rounded-lg"
                          onError={e => (e.currentTarget.style.display = "none")} />
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* 4. Project Timeline */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold font-display flex items-center gap-2"><Clock className="w-5 h-5 text-primary" /> 4. Project Timeline</h2>
                    <p className="text-sm text-muted-foreground mt-1">Show backers what happens after the campaign. Add 3–5 steps like launch, production, and delivery.</p>
                  </div>
                  <Button type="button" variant="default" size="sm" className="flex-shrink-0 shadow-sm"
                    onClick={() => setTimeline(p => [...p, emptyTimelineItem()])} data-testid="button-add-timeline">
                    <Plus className="w-4 h-4 mr-1" /> Add Step
                  </Button>
                </div>
              </div>
              <CardContent className="p-8 space-y-4">
                {timeline.length === 0 ? (
                  <div className="text-center py-8 rounded-xl border-2 border-dashed border-gray-200">
                    <Clock className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 font-medium">No timeline steps yet</p>
                    <Button type="button" variant="outline" size="sm" className="mt-4"
                      onClick={() => setTimeline(p => [...p, emptyTimelineItem()])}>
                      <Plus className="w-4 h-4 mr-1" /> Add first step
                    </Button>
                  </div>
                ) : timeline.map((item, idx) => (
                  <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50/50 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Step {idx + 1}</span>
                      <button type="button" onClick={() => setTimeline(p => p.filter((_, i) => i !== idx))}
                        className="text-red-400 hover:text-red-600 p-1 rounded" data-testid={`button-remove-timeline-${idx}`}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase text-gray-500">Step Title</Label>
                        <Input placeholder="e.g. Production begins" value={item.title}
                          onChange={e => setTimeline(p => p.map((t, i) => i === idx ? { ...t, title: e.target.value } : t))}
                          data-testid={`input-timeline-title-${idx}`} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase text-gray-500">Estimated Date</Label>
                        <Input type="month" value={item.date}
                          onChange={e => setTimeline(p => p.map((t, i) => i === idx ? { ...t, date: e.target.value } : t))}
                          data-testid={`input-timeline-date-${idx}`} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase text-gray-500">Short Description <span className="text-gray-400 font-normal normal-case">(optional)</span></Label>
                      <Input placeholder="Brief note about this step..." value={item.description}
                        onChange={e => setTimeline(p => p.map((t, i) => i === idx ? { ...t, description: e.target.value } : t))}
                        data-testid={`input-timeline-desc-${idx}`} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* 5. Timeline & Policy */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">5. Dates & Policy</h2>
                <p className="text-sm text-muted-foreground">Help backers understand what to expect.</p>
              </div>
              <CardContent className="p-8 space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Campaign End Date <span className="text-gray-400 text-xs">(optional)</span></Label>
                    <Input type="date" className="h-11" value={form.endDate}
                      onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} data-testid="input-end-date" />
                    <p className="text-xs text-muted-foreground">Shows a countdown on your public page.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Estimated Delivery Date <span className="text-gray-400 text-xs">(optional)</span></Label>
                    <Input type="month" className="h-11" value={form.deliveryDate}
                      onChange={e => setForm(f => ({ ...f, deliveryDate: e.target.value }))} data-testid="input-delivery" />
                    <p className="text-xs text-muted-foreground">When do you expect to deliver rewards to backers?</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Refund & Delay Policy</Label>
                  <Textarea placeholder="e.g. If delivery is delayed by more than 3 months, backers will be notified and offered a refund." rows={3} className="resize-none"
                    value={form.refundPolicy} onChange={e => setForm(f => ({ ...f, refundPolicy: e.target.value }))} data-testid="input-refund" />
                </div>
                <div className="space-y-2">
                  <Label>Transparency Note <span className="text-gray-400 text-xs">(optional)</span></Label>
                  <Textarea placeholder="Where are you based? How will funds be used? Any relevant background..." rows={3} className="resize-none"
                    value={form.transparencyInfo} onChange={e => setForm(f => ({ ...f, transparencyInfo: e.target.value }))} />
                </div>
              </CardContent>
            </Card>

            {/* 6. Terms */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <div className="flex items-start gap-3">
                <input type="checkbox" id="terms" checked={form.termsAccepted}
                  onChange={e => setForm(f => ({ ...f, termsAccepted: e.target.checked }))}
                  className="mt-1 w-4 h-4 rounded border-gray-300 text-primary cursor-pointer" data-testid="checkbox-terms" />
                <Label htmlFor="terms" className="cursor-pointer text-sm text-gray-700 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-primary inline mr-1.5 mb-0.5" />
                  I confirm that the information provided is accurate and that I am responsible for delivering rewards to supporters.
                  {isEditing && " I understand my campaign details will be updated immediately."}
                </Label>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-4">
              {isEditing ? (
                <>
                  <Button type="button" variant="outline" size="lg"
                    disabled={createMutation.isPending}
                    onClick={() => setLocation("/dashboard")}>
                    Cancel
                  </Button>
                  <Button type="button" size="lg" className="px-8 shadow-lg shadow-primary/25"
                    disabled={!canSubmit || createMutation.isPending}
                    onClick={() => { setSubmitMode("pending"); createMutation.mutate("pending"); }}
                    data-testid="button-save-changes">
                    {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    Save Changes
                  </Button>
                </>
              ) : (
                <>
                  <Button type="button" variant="outline" size="lg"
                    disabled={!form.title || createMutation.isPending}
                    onClick={() => { setSubmitMode("draft"); createMutation.mutate("draft"); }}>
                    {createMutation.isPending && submitMode === "draft" && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    Save as Draft
                  </Button>
                  <Button type="button" size="lg" className="px-8 shadow-lg shadow-primary/25"
                    disabled={!canSubmit || createMutation.isPending}
                    onClick={() => { setSubmitMode("pending"); createMutation.mutate("pending"); }}
                    data-testid="button-submit">
                    {createMutation.isPending && submitMode === "pending" && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    Submit for Review
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
