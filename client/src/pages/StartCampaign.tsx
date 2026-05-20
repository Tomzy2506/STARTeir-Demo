import { useState, useRef } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertCampaignSchema } from "@shared/schema";
import { useCreateCampaign } from "@/hooks/use-campaigns";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Loader2, Upload, Link, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = ["Clothing", "Technology", "Art", "Film", "Games", "Music", "Design"];

const formSchema = insertCampaignSchema.extend({
  goalAmount: z.coerce.number().min(100, "Goal must be at least €100"),
});

type FormData = z.infer<typeof formSchema>;

export default function StartCampaign() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const createCampaign = useCreateCampaign();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { creatorId: user?.id || 0 },
  });

  if (!authLoading && !user) {
    setLocation("/login");
    return null;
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
      setImageUrl(url);
      setValue("imageUrl", url);
      toast({ title: "Image uploaded" });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  }

  const onSubmit = (data: FormData) => {
    createCampaign.mutate({ ...data, creatorId: user!.id, imageUrl: imageUrl || data.imageUrl });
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

          {/* Approval notice */}
          <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-8">
            <Clock className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-yellow-800">Campaigns require approval</p>
              <p className="text-sm text-yellow-700 mt-0.5">Once you submit, your project will be reviewed by the STARTeir team before going live on the platform.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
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
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
              <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">Cover Image</h2>
                <p className="text-sm text-muted-foreground">Add a cover image to your campaign.</p>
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
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                    <div onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
                      {isUploading ? (
                        <p className="text-violet-600 font-medium">Uploading...</p>
                      ) : imageUrl && imageUrl.startsWith("/uploads/") ? (
                        <p className="text-green-600 font-medium">✓ Image uploaded — click to replace</p>
                      ) : (
                        <>
                          <Upload className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                          <p className="text-gray-600 font-medium">Click to choose a photo</p>
                          <p className="text-sm text-gray-400 mt-1">JPG, PNG, GIF, WebP up to 10MB</p>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Input placeholder="https://example.com/image.jpg" className="h-12"
                      value={imageUrl.startsWith("/uploads/") ? "" : imageUrl}
                      onChange={e => { setImageUrl(e.target.value); setValue("imageUrl", e.target.value); }}
                      data-testid="input-image-url" />
                    <p className="text-xs text-muted-foreground">Paste a direct image link (must be a .jpg, .png, etc. URL — Google Drive links won't work).</p>
                  </div>
                )}

                {imageUrl && (
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-muted border">
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover"
                      onError={e => (e.currentTarget.style.display = "none")} />
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-4">
              <Button type="button" variant="outline" size="lg" onClick={() => setLocation("/dashboard")}>Cancel</Button>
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
