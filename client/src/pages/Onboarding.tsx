import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { usePageMeta } from "@/lib/usePageMeta";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Globe, Instagram, Loader2, Rocket, Clock } from "lucide-react";

const COUNTRIES = [
  "Ireland", "United Kingdom", "United States", "Canada", "Australia",
  "Germany", "France", "Netherlands", "Spain", "Italy", "Other"
];

export default function Onboarding() {
  usePageMeta("Set Up Your Profile", "Tell us about yourself and your brand so we can set up your STARTeir creator profile.");
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    fullName: "",
    brandName: "",
    country: "",
    instagram: "",
    tiktok: "",
    website: "",
    launchReady: true,
  });

  useEffect(() => {
    if (!isLoading && !user) setLocation("/login");
    // Already onboarded → skip
    if (!isLoading && user?.onboardingComplete) setLocation("/dashboard");
  }, [user, isLoading]);

  const mutation = useMutation({
    mutationFn: async () => apiRequest("PATCH", "/api/user/onboarding", form),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: "Profile saved!", description: "Welcome to STARTeir. Let's launch your project." });
      setLocation(form.launchReady ? "/start" : "/dashboard");
    },
    onError: () => toast({ title: "Something went wrong", variant: "destructive" }),
  });

  if (isLoading) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-white to-purple-50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-primary/10 rounded-2xl mb-4">
            <Sparkles className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold text-gray-900">Tell us about yourself</h1>
          <p className="text-gray-500 mt-2">This helps us set up your creator profile. Takes less than a minute.</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl shadow-black/5 border border-gray-100 p-8 space-y-6">
          {/* Name */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Your full name <span className="text-red-500">*</span></Label>
              <Input placeholder="Jane Smith" value={form.fullName}
                onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} data-testid="input-fullname" />
            </div>
            <div className="space-y-1.5">
              <Label>Brand / project name <span className="text-red-500">*</span></Label>
              <Input placeholder="Mo Chlann" value={form.brandName}
                onChange={e => setForm(f => ({ ...f, brandName: e.target.value }))} data-testid="input-brandname" />
            </div>
          </div>

          {/* Country */}
          <div className="space-y-1.5">
            <Label>Country / location <span className="text-red-500">*</span></Label>
            <select value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              data-testid="select-country">
              <option value="">Select your country</option>
              {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Social links */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold text-gray-700">Social & web links <span className="text-gray-400 font-normal">(optional but helpful)</span></Label>
            <div className="space-y-2">
              <div className="relative">
                <Instagram className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input className="pl-9" placeholder="instagram.com/yourbrand" value={form.instagram}
                  onChange={e => setForm(f => ({ ...f, instagram: e.target.value }))} data-testid="input-instagram" />
              </div>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.37 6.37 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.75a4.85 4.85 0 01-1.01-.06z"/>
                </svg>
                <Input className="pl-9" placeholder="tiktok.com/@yourbrand" value={form.tiktok}
                  onChange={e => setForm(f => ({ ...f, tiktok: e.target.value }))} data-testid="input-tiktok" />
              </div>
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input className="pl-9" placeholder="yourwebsite.com" value={form.website}
                  onChange={e => setForm(f => ({ ...f, website: e.target.value }))} data-testid="input-website" />
              </div>
            </div>
          </div>

          {/* Launch readiness */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold text-gray-700">Are you ready to launch a campaign now?</Label>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setForm(f => ({ ...f, launchReady: true }))}
                className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${form.launchReady ? "border-primary bg-primary/5" : "border-gray-200 hover:border-gray-300"}`}
                data-testid="button-launch-ready">
                <Rocket className={`w-5 h-5 ${form.launchReady ? "text-primary" : "text-gray-400"}`} />
                <div>
                  <p className="font-semibold text-sm">Ready to launch</p>
                  <p className="text-xs text-gray-500">I have a campaign idea ready</p>
                </div>
              </button>
              <button type="button" onClick={() => setForm(f => ({ ...f, launchReady: false }))}
                className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${!form.launchReady ? "border-primary bg-primary/5" : "border-gray-200 hover:border-gray-300"}`}
                data-testid="button-launch-later">
                <Clock className={`w-5 h-5 ${!form.launchReady ? "text-primary" : "text-gray-400"}`} />
                <div>
                  <p className="font-semibold text-sm">Still preparing</p>
                  <p className="text-xs text-gray-500">I'll start a campaign later</p>
                </div>
              </button>
            </div>
          </div>

          <Button className="w-full h-12 text-base shadow-lg shadow-primary/20" data-testid="button-complete-onboarding"
            disabled={!form.fullName || !form.brandName || !form.country || mutation.isPending}
            onClick={() => mutation.mutate()}>
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {form.launchReady ? "Continue to Campaign Builder →" : "Go to My Dashboard →"}
          </Button>

          <p className="text-center text-xs text-gray-400">
            You can update all of this later from your account settings.
          </p>
        </div>
      </div>
    </div>
  );
}
