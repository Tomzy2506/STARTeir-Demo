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
import { Loader2, DollarSign, Image as ImageIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const CATEGORIES = ["Technology", "Art", "Film", "Games", "Music", "Design"];

// Extend schema for frontend form (e.g. coerce numbers)
const formSchema = insertCampaignSchema.extend({
  goalAmount: z.coerce.number().min(100, "Goal must be at least 100"),
});

type FormData = z.infer<typeof formSchema>;

export default function StartCampaign() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const createCampaign = useCreateCampaign();

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      creatorId: user?.id || 0, // Will be overwritten by backend or handled there
    }
  });

  // Redirect if not logged in
  if (!authLoading && !user) {
    setLocation("/login");
    return null;
  }

  const onSubmit = (data: FormData) => {
    // Ensure creatorId is correct
    createCampaign.mutate({ ...data, creatorId: user!.id });
  };

  const watchImage = watch("imageUrl");

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-display font-bold mb-3">Start your campaign</h1>
            <p className="text-muted-foreground text-lg">Tell your story and bring your project to life.</p>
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
                  <Input 
                    id="title" 
                    placeholder="My Awesome Project" 
                    className="h-12 text-lg" 
                    {...register("title")} 
                  />
                  {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Select onValueChange={(val) => setValue("category", val)}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {errors.category && <p className="text-sm text-destructive">{errors.category.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="goal">Funding Goal</Label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input 
                        id="goal" 
                        type="number" 
                        className="pl-9 h-12"
                        placeholder="5000"
                        {...register("goalAmount")} 
                      />
                    </div>
                    {errors.goalAmount && <p className="text-sm text-destructive">{errors.goalAmount.message}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea 
                    id="description" 
                    placeholder="Tell us about your project..." 
                    className="min-h-[150px] resize-none p-4"
                    {...register("description")} 
                  />
                  {errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl shadow-black/5 overflow-hidden">
               <div className="bg-primary/5 p-8 border-b border-primary/10">
                <h2 className="text-xl font-bold font-display">Media</h2>
                <p className="text-sm text-muted-foreground">Add a cover image to your campaign.</p>
              </div>
              <CardContent className="p-8 space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="imageUrl">Cover Image URL</Label>
                  {/* Note: In a real app we would use file upload. For this demo we use URL string. */}
                  <div className="relative">
                    <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                      id="imageUrl" 
                      placeholder="https://images.unsplash.com/..." 
                      className="pl-9 h-12"
                      {...register("imageUrl")} 
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">Paste a URL from Unsplash or other image host.</p>
                </div>

                {watchImage && (
                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-muted border">
                    <img src={watchImage} alt="Preview" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-4">
              <Button type="button" variant="outline" size="lg" onClick={() => setLocation("/dashboard")}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                size="lg" 
                className="px-8 shadow-lg shadow-primary/25 hover:shadow-primary/40"
                disabled={createCampaign.isPending}
              >
                {createCampaign.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Launch Campaign
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
