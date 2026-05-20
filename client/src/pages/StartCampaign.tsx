import { useState, useRef, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertCampaignSchema, type Reward } from "@shared/schema";
import { useCreateCampaign } from "@/hooks/use-campaigns";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Loader2, Upload, Link, Clock, Plus, Trash2, Gift, ImageIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = ["Clothing", "Technology", "Art", "Film", "Games", "Music", "Design"];

const formSchema = insertCampaignSchema.extend({
  goalAmount: z.coerce.number().min(100, "Goal must be at least €100"),
});
type FormData = z.infer<typeof formSchema>;

type RewardDraft = Reward & { _imageTab: "upload" | "url"; _uploading: boolean };

function emptyReward(): RewardDraft {
  return { title: "", description: "", stripeLink: "", imageUrl: "", _imageTab: "upload", _uploading: false };
}

export default function StartCampaign() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const createCampaign = useCreateCampaign();
  const { toast } = useToast();

  // Main image
  const mainFileRef = useRef<HTMLInputElement>(null);
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  // Rewards
  const [rewards, setRewards] = useState<RewardDraft[]>([]);
  const rewardFileRefs = useRef<(HTMLInputElement | null)[]>([]);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { creatorId: user?.id || 0 },
  });

  useEffect(() => {
    if (!authLoading && !user) setLocation("/login");
  }, [authLoading, user]);

  if (!authLoading && !user) return null;

  async function uploadImage(file: File): Promise<string> {
    const fd = new FormData();
    fd.append("image", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) throw new Error("Upload failed");
    return (await res.json()).url;
  }

  async function handleMainFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const url = await uploadImage(file);
      setImageUrl(url);
      setValue("imageUrl", url);
      toast({ title: "Image uploaded" });
    } catch { toast({ title: "Upload failed", variant: "destructive" }); }
    finally { setIsUploading(false); }
  }

  async function handleRewardFileChange(idx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRewards(prev => prev.map((r, i) => i === idx ? { ...r, _uploading: true } : r));
    try {
      const url = await uploadImage(file);
      setRewards(prev => prev.map((r, i) => i === idx ? { ...r, imageUrl: url, _uploading: false } : r));
      toast({ title: "Reward image uploaded" });
    } catch {
      setRewards(prev => prev.map((r, i) => i === idx ? { ...r, _uploading: false } : r));
      toast({ title: "Upload failed", variant: "destructive" });
    }
  }

  function addReward() { setRewards(prev => [...prev, emptyReward()]); }
  function removeReward(idx: number) { setRewards(prev => prev.filter((_, i) => i !== idx)); }
  function updateReward(idx: number, patch: Partial<RewardDraft>) {
    setRewards(prev => prev.map((r, i) => i === idx ? { ...r, ...patch } : r));
  }

  const onSubmit = (data: FormData) => {
    const cleanRewards: Reward[] = rewards
      .filter(r => r.title.trim())
      .map(({ title, description, stripeLink, imageUrl }) => ({
        title, description, stripeLink, imageUrl
      }));
    createCampaign.mutate({
      ...data,
      creatorId: user!.id,
      imageUrl: imageUrl || data.imageUrl,
      rewards: cleanRewards.length ? cleanRewards : undefined,
    });
  };

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-display font-bold mb-3">Start your campaign</h1>
            <p className="text-muted-foreground text-lg">Tell your story and bring your project to life.</p>
          </div>

          <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-8">
            <Clock className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-yellow-800">Campaigns require approval</p>
              <p className="text-sm text-yellow-700 mt-0.5">Once you submit, your project will be reviewed by the STARTeir team before going live.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
            {/* Project Details */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">Project Details</h2>
                <p className="text-sm text-muted-foreground">The basics of your campaign.</p>
              </div>
              <CardContent className="p-8 space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="title">Project Title</Label>
                  <Input id="title" placeholder="My Awesome Project" className="h-12 text-lg" {...register("title")} data-testid="input-title" />
                  {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select onValueChange={val => setValue("category", val)}>
                      <SelectTrigger className="h-12" data-testid="select-category">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {errors.category && <p className="text-sm text-destructive">{errors.category.message}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="goal">Funding Goal (€)</Label>
                    <Input id="goal" type="number" className="h-12" placeholder="5000" {...register("goalAmount")} data-testid="input-goal" />
                    {errors.goalAmount && <p className="text-sm text-destructive">{errors.goalAmount.message}</p>}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea id="description" placeholder="Tell us about your project..." className="min-h-[150px] resize-none p-4" {...register("description")} data-testid="input-description" />
                  {errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transparency">Transparency / About (optional)</Label>
                  <Textarea id="transparency" placeholder="How will funds be used? Where are you based? What's your background?" className="min-h-[100px] resize-none p-4" {...register("transparencyInfo")} data-testid="input-transparency" />
                </div>
              </CardContent>
            </Card>

            {/* Cover Image */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">Cover Image</h2>
                <p className="text-sm text-muted-foreground">A strong image makes a big difference.</p>
              </div>
              <CardContent className="p-8 space-y-4">
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  <button type="button" onClick={() => setImageTab("upload")}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${imageTab === "upload" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                    data-testid="tab-upload">
                    <Upload className="w-4 h-4" /> Upload from computer
                  </button>
                  <button type="button" onClick={() => setImageTab("url")}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${imageTab === "url" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                    data-testid="tab-url">
                    <Link className="w-4 h-4" /> Use a web link
                  </button>
                </div>
                {imageTab === "upload" ? (
                  <div>
                    <input ref={mainFileRef} type="file" accept="image/*" className="hidden" onChange={handleMainFileChange} />
                    <div onClick={() => mainFileRef.current?.click()}
                      className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
                      {isUploading ? <p className="text-violet-600 font-medium">Uploading...</p>
                        : imageUrl?.startsWith("/uploads/") ? <p className="text-green-600 font-medium">✓ Image uploaded — click to replace</p>
                        : <><Upload className="w-10 h-10 text-gray-300 mx-auto mb-3" /><p className="text-gray-600 font-medium">Click to choose a photo</p><p className="text-sm text-gray-400 mt-1">JPG, PNG, GIF, WebP up to 10MB</p></>}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Input placeholder="https://example.com/image.jpg" className="h-12"
                      value={imageUrl?.startsWith("/uploads/") ? "" : imageUrl}
                      onChange={e => { setImageUrl(e.target.value); setValue("imageUrl", e.target.value); }}
                      data-testid="input-image-url" />
                    <p className="text-xs text-muted-foreground">Paste a direct image link.</p>
                  </div>
                )}
                {imageUrl && (
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-muted border">
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = "none")} />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Rewards */}
            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10 flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold font-display flex items-center gap-2">
                    <Gift className="w-5 h-5 text-primary" /> Rewards
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">Create reward tiers for your backers. Each reward can have a payment link so backers can buy directly.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addReward} className="flex-shrink-0 ml-4" data-testid="button-add-reward">
                  <Plus className="w-4 h-4 mr-1" /> Add Reward
                </Button>
              </div>
              <CardContent className="p-8 space-y-6">
                {rewards.length === 0 ? (
                  <div className="text-center py-10 rounded-xl border-2 border-dashed border-gray-200">
                    <Gift className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 font-medium">No rewards yet</p>
                    <p className="text-sm text-gray-400 mt-1">Click "Add Reward" to create your first reward tier.</p>
                    <Button type="button" variant="outline" size="sm" onClick={addReward} className="mt-4">
                      <Plus className="w-4 h-4 mr-1" /> Add Reward
                    </Button>
                  </div>
                ) : (
                  rewards.map((reward, idx) => (
                    <RewardEditor
                      key={idx}
                      idx={idx}
                      reward={reward}
                      fileRef={el => { rewardFileRefs.current[idx] = el; }}
                      onUpdate={patch => updateReward(idx, patch)}
                      onRemove={() => removeReward(idx)}
                      onFileChange={e => handleRewardFileChange(idx, e)}
                    />
                  ))
                )}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-4">
              <Button type="button" variant="outline" size="lg" onClick={() => setLocation("/")}>Cancel</Button>
              <Button type="submit" size="lg" className="px-8 shadow-lg shadow-primary/25" disabled={createCampaign.isPending || isUploading} data-testid="button-submit">
                {createCampaign.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit for Approval
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function RewardEditor({
  idx, reward, fileRef, onUpdate, onRemove, onFileChange
}: {
  idx: number;
  reward: RewardDraft;
  fileRef: (el: HTMLInputElement | null) => void;
  onUpdate: (patch: Partial<RewardDraft>) => void;
  onRemove: () => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const internalRef = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-6 space-y-5" data-testid={`reward-editor-${idx}`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Reward #{idx + 1}</span>
        <button type="button" onClick={onRemove}
          className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg p-1.5 transition-colors"
          data-testid={`button-remove-reward-${idx}`}>
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Reward Name *</Label>
          <Input placeholder="e.g. Early Supporter" value={reward.title}
            onChange={e => onUpdate({ title: e.target.value })} data-testid={`input-reward-title-${idx}`} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Stripe Payment Link</Label>
          <Input placeholder="https://buy.stripe.com/..." value={reward.stripeLink || ""}
            onChange={e => onUpdate({ stripeLink: e.target.value })} data-testid={`input-reward-stripe-${idx}`} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Description</Label>
        <Textarea placeholder="What do backers get? When will it ship?" rows={2} className="resize-none"
          value={reward.description} onChange={e => onUpdate({ description: e.target.value })}
          data-testid={`input-reward-desc-${idx}`} />
      </div>

      {/* Reward image */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Reward Image</Label>
        <div className="flex rounded-lg border border-gray-200 overflow-hidden">
          <button type="button" onClick={() => onUpdate({ _imageTab: "upload" })}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors ${reward._imageTab === "upload" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
            <Upload className="w-3.5 h-3.5" /> Upload
          </button>
          <button type="button" onClick={() => onUpdate({ _imageTab: "url" })}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors ${reward._imageTab === "url" ? "bg-violet-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
            <Link className="w-3.5 h-3.5" /> Web link
          </button>
        </div>

        {reward._imageTab === "upload" ? (
          <div>
            <input
              ref={el => { internalRef.current = el; fileRef(el); }}
              type="file" accept="image/*" className="hidden" onChange={onFileChange} />
            <div onClick={() => internalRef.current?.click()}
              className="border border-dashed border-gray-300 rounded-lg p-5 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
              {reward._uploading ? <p className="text-xs text-violet-600">Uploading...</p>
                : reward.imageUrl?.startsWith("/uploads/") ? <p className="text-xs text-green-600">✓ Uploaded — click to replace</p>
                : <><ImageIcon className="w-6 h-6 text-gray-300 mx-auto mb-1" /><p className="text-xs text-gray-500">Click to upload</p></>}
            </div>
          </div>
        ) : (
          <Input placeholder="https://example.com/reward.jpg" className="text-sm"
            value={reward.imageUrl?.startsWith("/uploads/") ? "" : (reward.imageUrl || "")}
            onChange={e => onUpdate({ imageUrl: e.target.value })}
            data-testid={`input-reward-image-url-${idx}`} />
        )}

        {reward.imageUrl && (
          <div className="relative">
            <img src={reward.imageUrl} alt="Reward preview" className="w-full h-32 object-cover rounded-lg"
              onError={e => (e.currentTarget.style.display = "none")} />
            <button type="button" onClick={() => onUpdate({ imageUrl: "" })}
              className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded hover:bg-black/70">Remove</button>
          </div>
        )}
      </div>
    </div>
  );
}
