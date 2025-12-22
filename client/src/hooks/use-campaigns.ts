import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertCampaign, type InsertTier, type InsertBacking } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export function useCampaigns(filters?: { category?: string; creatorId?: number }) {
  const queryString = filters 
    ? "?" + new URLSearchParams(
        Object.entries(filters).reduce((acc, [k, v]) => v ? { ...acc, [k]: String(v) } : acc, {})
      ).toString()
    : "";

  return useQuery({
    queryKey: [api.campaigns.list.path, filters],
    queryFn: async () => {
      const res = await fetch(api.campaigns.list.path + queryString);
      if (!res.ok) throw new Error("Failed to fetch campaigns");
      return api.campaigns.list.responses[200].parse(await res.json());
    },
  });
}

export function useCampaign(id: number) {
  return useQuery({
    queryKey: [api.campaigns.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.campaigns.get.path, { id });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch campaign");
      return api.campaigns.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  return useMutation({
    mutationFn: async (data: InsertCampaign) => {
      const res = await fetch(api.campaigns.create.path, {
        method: api.campaigns.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("You must be logged in");
        throw new Error("Failed to create campaign");
      }
      return api.campaigns.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.campaigns.list.path] });
      toast({ title: "Campaign Created!", description: "Your project is now live." });
      setLocation("/dashboard");
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useTiers(campaignId: number) {
  return useQuery({
    queryKey: [api.tiers.list.path, campaignId],
    queryFn: async () => {
      const url = buildUrl(api.tiers.list.path, { id: campaignId });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch tiers");
      return api.tiers.list.responses[200].parse(await res.json());
    },
    enabled: !!campaignId,
  });
}

export function useBackProject() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertBacking) => {
      const res = await fetch(api.backings.create.path, {
        method: api.backings.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("Please login to back this project");
        throw new Error("Failed to back project");
      }
      return api.backings.create.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      // Invalidate campaign details to refresh progress bar
      queryClient.invalidateQueries({ queryKey: [api.campaigns.get.path, variables.campaignId] });
      // Invalidate user backings
      queryClient.invalidateQueries({ queryKey: [api.backings.list.path] });
      toast({ title: "Success!", description: "Thank you for backing this project!" });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
}

export function useMyBackings() {
  return useQuery({
    queryKey: [api.backings.list.path],
    queryFn: async () => {
      const res = await fetch(api.backings.list.path);
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch backings");
      return api.backings.list.responses[200].parse(await res.json());
    },
  });
}
