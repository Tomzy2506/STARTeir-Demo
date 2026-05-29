import { Navbar } from "@/components/Navbar";
import { useCampaign } from "@/hooks/use-campaigns";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  CheckCircle2, Gift, Globe, Instagram,
  CalendarClock, ShieldCheck, Info, Bell, Copy, Share2, MessageCircle,
  Megaphone, ChevronRight, ChevronLeft, X, Users, Clock,
} from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ImageIcon } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { usePageMeta } from "@/lib/usePageMeta";
import type { Reward, CampaignUpdate } from "@shared/schema";

// ── Lightbox ────────────────────────────────────────────────────────────────
function Lightbox({ images, startIdx, fit, onClose }: {
  images: string[]; startIdx: number; fit: string; onClose: () => void;
}) {
  const [idx, setIdx] = useState(startIdx);
  const touchStartX = useRef(0);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setIdx(i => (i - 1 + images.length) % images.length);
      if (e.key === "ArrowRight") setIdx(i => (i + 1) % images.length);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const fitClass: Record<string, string> = {
    cover: "object-cover", contain: "object-contain",
    top: "object-cover object-top", center: "object-cover object-center",
    bottom: "object-cover object-bottom",
  };

  return (
    <div
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center"
      onClick={onClose}
      onTouchStart={e => { touchStartX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (dx > 40) setIdx(i => (i - 1 + images.length) % images.length);
        else if (dx < -40) setIdx(i => (i + 1) % images.length);
      }}
      data-testid="lightbox-overlay"
    >
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 rounded-full w-10 h-10 flex items-center justify-center z-10 transition-colors"
        data-testid="button-lightbox-close"
      >
        <X className="w-5 h-5" />
      </button>

      {images.length > 1 && (
        <>
          <button
            onClick={e => { e.stopPropagation(); setIdx(i => (i - 1 + images.length) % images.length); }}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 rounded-full w-11 h-11 flex items-center justify-center z-10 transition-colors"
            data-testid="button-lightbox-prev"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={e => { e.stopPropagation(); setIdx(i => (i + 1) % images.length); }}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 rounded-full w-11 h-11 flex items-center justify-center z-10 transition-colors"
            data-testid="button-lightbox-next"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      <img
        src={images[idx]}
        alt=""
        className={`max-w-[90vw] max-h-[90vh] rounded-lg shadow-2xl ${fitClass[fit] ?? "object-contain"}`}
        onClick={e => e.stopPropagation()}
      />

      {images.length > 1 && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-2 z-10">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={e => { e.stopPropagation(); setIdx(i); }}
              className={`h-1.5 rounded-full transition-all ${i === idx ? "bg-white w-5" : "bg-white/40 hover:bg-white/60 w-1.5"}`}
              data-testid={`button-lightbox-dot-${i}`}
            />
          ))}
        </div>
      )}

      <div className="absolute bottom-5 right-5 text-white/40 text-xs z-10">
        {idx + 1} / {images.length}
      </div>
    </div>
  );
}

// ── Image Gallery (carousel + thumbnails) ────────────────────────────────────
function ImageGallery({ images, fit, onOpenLightbox }: {
  images: string[]; fit: string; onOpenLightbox: (idx: number) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fitClass: Record<string, string> = {
    cover: "object-cover object-center", contain: "object-contain",
    top: "object-cover object-top", center: "object-cover object-center",
    bottom: "object-cover object-bottom",
  };
  const imgFit = fitClass[fit] ?? "object-cover object-center";
  const containBg = fit === "contain" ? "bg-black/5" : "";

  useEffect(() => {
    if (images.length <= 1 || paused) { if (timerRef.current) clearInterval(timerRef.current); return; }
    timerRef.current = setInterval(() => setIdx(i => (i + 1) % images.length), 7000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [images.length, paused]);

  function go(n: number) { setPaused(true); setIdx(i => (i + n + images.length) % images.length); }
  function goTo(n: number) { setPaused(true); setIdx(n); }

  if (images.length === 0) {
    return (
      <div className="w-full rounded-2xl overflow-hidden bg-muted shadow-md aspect-[4/3] sm:aspect-[16/9] flex flex-col items-center justify-center text-muted-foreground gap-2">
        <ImageIcon className="w-10 h-10 opacity-30" />
        <p className="text-sm">No image yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Main frame */}
      <div
        className={`relative w-full rounded-2xl overflow-hidden shadow-md aspect-[4/3] sm:aspect-[16/9] max-h-[480px] ${containBg} bg-muted cursor-zoom-in`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={e => { touchStartX.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          if (dx > 40) go(-1);
          else if (dx < -40) go(1);
        }}
        onClick={() => onOpenLightbox(idx)}
        data-testid="campaign-gallery"
      >
        {images.map((url, i) => (
          <img
            key={i}
            src={url}
            alt=""
            loading={i === 0 ? "eager" : "lazy"}
            className={`absolute inset-0 w-full h-full transition-opacity duration-500 ${imgFit} ${i === idx ? "opacity-100" : "opacity-0 pointer-events-none"}`}
          />
        ))}

        {images.length > 1 && (
          <>
            <button
              onClick={e => { e.stopPropagation(); go(-1); }}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/65 text-white rounded-full w-9 h-9 items-center justify-center transition-colors z-10 focus:outline-none"
              aria-label="Previous image"
              data-testid="button-gallery-prev"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={e => { e.stopPropagation(); go(1); }}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/65 text-white rounded-full w-9 h-9 items-center justify-center transition-colors z-10 focus:outline-none"
              aria-label="Next image"
              data-testid="button-gallery-next"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {images.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
            {images.map((_, i) => (
              <button
                key={i}
                onClick={e => { e.stopPropagation(); goTo(i); }}
                className={`h-1.5 rounded-full transition-all focus:outline-none ${i === idx ? "bg-white w-5" : "bg-white/50 hover:bg-white/75 w-1.5"}`}
                aria-label={`Image ${i + 1}`}
                data-testid={`button-gallery-dot-${i}`}
              />
            ))}
          </div>
        )}

        <div className="absolute top-3 right-3 bg-black/40 text-white/80 text-xs px-2 py-0.5 rounded-full z-10 pointer-events-none">
          Click to expand
        </div>
      </div>

      {/* Thumbnail strip */}
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {images.map((url, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className={`flex-shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 transition-all focus:outline-none ${i === idx ? "border-primary opacity-100 shadow-sm" : "border-transparent opacity-50 hover:opacity-80"}`}
              aria-label={`Thumbnail ${i + 1}`}
              data-testid={`button-thumbnail-${i}`}
            >
              <img src={url} alt="" className={`w-full h-full ${imgFit}`} loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectDetail() {
  const [, params] = useRoute("/project/:id");
  const id = parseInt(params?.id || "0");
  const { data: campaign, isLoading } = useCampaign(id);
  const { toast } = useToast();
  const [followEmail, setFollowEmail] = useState("");
  const [followed, setFollowed] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  usePageMeta(
    campaign?.title ?? "Campaign",
    campaign?.description ?? "Back this campaign on STARTeir and help bring a creative Irish project to life."
  );

  const { data: updates = [] } = useQuery<CampaignUpdate[]>({
    queryKey: ["/api/campaigns", id, "updates"],
    queryFn: () => fetch(`/api/campaigns/${id}/updates`).then(r => r.json()),
    enabled: !!campaign,
  });

  const followMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/campaigns/${id}/follow`, { email: followEmail }),
    onSuccess: () => { setFollowed(true); setFollowEmail(""); },
    onError: () => toast({ title: "Could not subscribe", description: "Please check your email address.", variant: "destructive" }),
  });

  if (isLoading) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-20 flex justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    </div>
  );

  if (!campaign) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Campaign Not Found</h1>
      </div>
    </div>
  );

  const pct = Math.min(Math.round((campaign.currentAmount / campaign.goalAmount) * 100), 100);
  const rewards: Reward[] = (campaign as any).rewards ?? [];
  const creatorName: string = (campaign as any).creatorName || "Creator";
  const campaignUrl = typeof window !== "undefined" ? window.location.href : "";

  const galleryImages: string[] = (campaign as any).galleryImages ?? [];
  const allImages: string[] = [
    ...(campaign.imageUrl ? [campaign.imageUrl] : []),
    ...galleryImages,
  ];
  const imageFit: string = (campaign as any).imageFit ?? "cover";
  const backerCount: number = (campaign as any).backerCount ?? 0;
  const endDate: string | undefined = (campaign as any).endDate;
  const timelineItems: { title: string; date: string; description: string }[] = (campaign as any).timeline ?? [];

  const daysRemaining = endDate
    ? Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000))
    : null;

  function share(platform: string) {
    const title = campaign!.title;
    const url = campaignUrl;
    if (platform === "copy") { navigator.clipboard.writeText(url); toast({ title: "Link copied to clipboard!" }); }
    else if (platform === "whatsapp") window.open(`https://wa.me/?text=${encodeURIComponent(title + " — " + url)}`, "_blank");
    else if (platform === "twitter") window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, "_blank");
    else if (platform === "facebook") window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "_blank");
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <Navbar />

      {lightboxIdx !== null && (
        <Lightbox
          images={allImages}
          startIdx={lightboxIdx}
          fit={imageFit}
          onClose={() => setLightboxIdx(null)}
        />
      )}

      {/* Page header */}
      <div className="bg-background pt-8 pb-6 border-b">
        <div className="container mx-auto px-4">
          <div className="flex gap-2 mb-3">
            <Badge variant="secondary" className="bg-primary/10 text-primary">{campaign.category}</Badge>
            <Badge variant="outline" className="text-xs text-muted-foreground border-dashed">Pilot Campaign</Badge>
          </div>
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-3 leading-tight">{campaign.title}</h1>
          <p className="text-lg text-muted-foreground max-w-3xl">{campaign.description}</p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

          {/* Left: Main content */}
          <div className="lg:col-span-2 space-y-8">

            <ImageGallery images={allImages} fit={imageFit} onOpenLightbox={setLightboxIdx} />

            {/* Stripe / backer notice */}
            <div className="flex items-start gap-3 bg-secondary border border-primary/15 rounded-xl p-4">
              <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground/80">
                <strong className="text-foreground">Payments are processed securely through Stripe.</strong> No STARTeir account is required to support this campaign.
              </p>
            </div>

            {/* Story */}
            {((campaign as any).fullStory || campaign.description) && (
              <div className="space-y-5">
                <h2 className="text-2xl font-bold font-display border-b border-border pb-3">About this project</h2>
                <div className="prose prose-lg max-w-none text-foreground/80 leading-relaxed whitespace-pre-wrap">
                  {(campaign as any).fullStory || campaign.description}
                </div>
              </div>
            )}

            {/* Timeline */}
            {timelineItems.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold font-display flex items-center gap-2 border-b border-border pb-3">
                  <Clock className="w-5 h-5 text-primary" /> What happens next
                </h2>
                <div className="relative">
                  <div className="absolute left-4 top-2 bottom-2 w-0.5 bg-primary/15" />
                  <div className="space-y-5">
                    {timelineItems.map((item, i) => (
                      <div key={i} className="flex gap-4 relative">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center z-10">
                          <span className="text-primary text-xs font-bold">{i + 1}</span>
                        </div>
                        <div className="flex-1 pb-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="font-semibold text-sm">{item.title}</span>
                            {item.date && (
                              <span className="text-xs text-primary bg-primary/8 px-2 py-0.5 rounded-full">{item.date}</span>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Transparency */}
            {campaign.transparencyInfo && (
              <div className="p-5 bg-primary/5 rounded-xl border border-primary/10">
                <h3 className="text-base font-bold font-display flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-primary" /> Where the funds go
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{campaign.transparencyInfo}</p>
              </div>
            )}

            {/* Timeline & Policy */}
            {((campaign as any).deliveryDate || (campaign as any).refundPolicy) && (
              <div className="grid md:grid-cols-2 gap-4">
                {(campaign as any).deliveryDate && (
                  <div className="p-5 rounded-xl bg-muted border border-border">
                    <div className="flex items-center gap-2 mb-1.5">
                      <CalendarClock className="w-4 h-4 text-primary" />
                      <span className="font-semibold text-sm">Estimated Delivery</span>
                    </div>
                    <p className="text-muted-foreground text-sm">{(campaign as any).deliveryDate}</p>
                  </div>
                )}
                {(campaign as any).refundPolicy && (
                  <div className="p-5 rounded-xl bg-muted border border-border">
                    <div className="flex items-center gap-2 mb-1.5">
                      <ShieldCheck className="w-4 h-4 text-primary" />
                      <span className="font-semibold text-sm">Refund Policy</span>
                    </div>
                    <p className="text-muted-foreground text-sm">{(campaign as any).refundPolicy}</p>
                  </div>
                )}
              </div>
            )}

            {/* Milestones */}
            {campaign.milestones && campaign.milestones.length > 0 && (
              <div>
                <h3 className="text-lg font-bold font-display mb-3">Milestones</h3>
                <div className="space-y-2">
                  {campaign.milestones.map((m, i) => (
                    <div key={i} className="flex items-start gap-3 p-4 rounded-lg bg-muted/50 border border-border">
                      <div className="mt-0.5">
                        {m.completed
                          ? <CheckCircle2 className="w-5 h-5 text-primary" />
                          : <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />}
                      </div>
                      <div>
                        <p className={`font-semibold text-sm ${m.completed ? "text-foreground" : "text-muted-foreground"}`}>{m.title}</p>
                        <p className="text-xs text-muted-foreground">Target: €{m.target.toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Share buttons */}
            <div className="border border-border rounded-xl p-5 bg-card">
              <div className="flex items-center gap-2 mb-3">
                <Share2 className="w-4 h-4 text-primary" />
                <h4 className="font-semibold text-sm">Share this campaign</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => share("copy")} data-testid="button-share-copy">
                  <Copy className="w-3.5 h-3.5" /> Copy link
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-green-700 border-green-200 hover:bg-green-50"
                  onClick={() => share("whatsapp")} data-testid="button-share-whatsapp">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-sky-700 border-sky-200 hover:bg-sky-50"
                  onClick={() => share("twitter")} data-testid="button-share-twitter">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                  X / Twitter
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-blue-700 border-blue-200 hover:bg-blue-50"
                  onClick={() => share("facebook")} data-testid="button-share-facebook">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  Facebook
                </Button>
              </div>
            </div>

            {/* Follow / get updates */}
            <div className="border border-border rounded-xl p-5 bg-card">
              <div className="flex items-center gap-2 mb-3">
                <Bell className="w-4 h-4 text-primary" />
                <h4 className="font-semibold text-sm">Get campaign updates</h4>
              </div>
              {followed ? (
                <div className="flex items-center gap-2 text-sm text-primary font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  You're following this campaign. We'll send you updates.
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input type="email" placeholder="your@email.com" value={followEmail}
                    onChange={e => setFollowEmail(e.target.value)}
                    className="flex-1 h-9 text-sm" data-testid="input-follow-email"
                    onKeyDown={e => { if (e.key === "Enter") followMutation.mutate(); }}
                  />
                  <Button size="sm" className="h-9 px-4 text-sm" onClick={() => followMutation.mutate()}
                    disabled={followMutation.isPending || !followEmail} data-testid="button-follow-campaign">
                    {followMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Follow"}
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-2">No account needed. Unsubscribe at any time.</p>
            </div>

            {/* Campaign Updates */}
            {updates.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold font-display flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-primary" /> Campaign Updates
                </h2>
                {updates.map(update => (
                  <div key={update.id} className="border border-border rounded-xl p-5 bg-card">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-base">{update.title}</h3>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {new Date(update.createdAt).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{update.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Sticky sidebar */}
          <div className="space-y-5">
            <div className="lg:sticky lg:top-24 space-y-4">

              {/* Progress card */}
              <Card className="border-2 border-primary/20 shadow-xl shadow-primary/5">
                <CardHeader className="pb-4">
                  <div className="space-y-3">
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-3xl font-bold text-primary">€{campaign.currentAmount.toLocaleString()}</span>
                      <span className="text-muted-foreground text-sm">of €{campaign.goalAmount.toLocaleString()} goal</span>
                    </div>
                    <Progress value={pct} className="h-2.5" />
                    <div className="flex items-center justify-between gap-2 text-sm flex-wrap">
                      <span className="font-semibold text-primary">{pct}% funded</span>
                      {backerCount > 0 && (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Users className="w-3.5 h-3.5" />
                          {backerCount} backer{backerCount !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {daysRemaining !== null && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Clock className="w-3.5 h-3.5" />
                        {daysRemaining === 0 ? "Last day!" : `${daysRemaining} day${daysRemaining !== 1 ? "s" : ""} remaining`}
                      </div>
                    )}
                  </div>
                </CardHeader>
              </Card>

              {/* Creator */}
              <Card className="border border-border">
                <CardContent className="pt-4 pb-4">
                  <Link href={`/creator/${campaign.creatorId}`} data-testid="link-view-creator-profile">
                    <div className="flex items-center gap-3 mb-3 cursor-pointer group">
                      <Avatar className="h-10 w-10 ring-2 ring-transparent group-hover:ring-primary/30 transition-all">
                        <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm">
                          {creatorName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-sm group-hover:text-primary transition-colors">{creatorName}</p>
                        <p className="text-xs text-muted-foreground">Campaign Creator</p>
                      </div>
                    </div>
                  </Link>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {(campaign as any).creatorInstagram && (
                      <a href={(campaign as any).creatorInstagram.startsWith("http") ? (campaign as any).creatorInstagram : `https://instagram.com/${(campaign as any).creatorInstagram.replace(/^@/, "")}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors" data-testid="link-creator-instagram">
                        <Instagram className="w-3.5 h-3.5" /> Instagram
                      </a>
                    )}
                    {(campaign as any).creatorTiktok && (
                      <a href={(campaign as any).creatorTiktok.startsWith("http") ? (campaign as any).creatorTiktok : `https://tiktok.com/@${(campaign as any).creatorTiktok.replace(/^@/, "")}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors" data-testid="link-creator-tiktok">
                        <SiTiktok className="w-3 h-3" /> TikTok
                      </a>
                    )}
                    {(campaign as any).creatorWebsite && (
                      <a href={(campaign as any).creatorWebsite.startsWith("http") ? (campaign as any).creatorWebsite : `https://${(campaign as any).creatorWebsite}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors" data-testid="link-creator-website">
                        <Globe className="w-3.5 h-3.5" /> Website
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Rewards */}
              {rewards.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-primary" />
                    <h3 className="font-display font-bold text-base">Support this project</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Choose a reward — you'll go directly to Stripe checkout. No account needed.
                  </p>
                  {rewards.map((reward, i) => (
                    <RewardCard key={i} reward={reward} campaignId={id} />
                  ))}
                </div>
              )}

              {/* Trust badge */}
              <div className="flex items-start gap-2 p-3 bg-secondary rounded-xl border border-primary/10 text-xs text-muted-foreground">
                <ShieldCheck className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                <span>Payments processed securely via Stripe. No STARTeir account required to support this campaign.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RewardCard({ reward, campaignId }: { reward: Reward; campaignId: number }) {
  const stripeUrl = reward.stripeLink
    ? (() => {
        try {
          const u = new URL(reward.stripeLink);
          u.searchParams.set("success_url", `${window.location.origin}/thank-you?campaign=${campaignId}`);
          return u.toString();
        } catch { return reward.stripeLink; }
      })()
    : null;

  const lines = reward.description
    ? reward.description.split(/\n+/).filter(l => l.trim())
    : [];

  return (
    <div className="rounded-xl border-2 border-border bg-card shadow-sm overflow-hidden hover:border-primary/40 hover:shadow-md transition-all group">
      {reward.imageUrl && (
        <div className="w-full h-48 overflow-hidden bg-muted">
          <img
            src={reward.imageUrl}
            alt={reward.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={e => { e.currentTarget.parentElement!.style.display = "none"; }}
          />
        </div>
      )}
      <div className="p-4 space-y-3">
        <p className="font-bold text-sm leading-tight">{reward.title}</p>
        {lines.length > 0 && (
          <div className="space-y-1">
            {lines.slice(0, 5).map((line, i) => (
              <p key={i} className="text-xs text-muted-foreground leading-relaxed flex gap-1.5">
                <span className="text-primary flex-shrink-0 mt-0.5">·</span>
                <span>{line.replace(/^[*•·\-]\s*/, "")}</span>
              </p>
            ))}
            {lines.length > 5 && (
              <p className="text-xs text-muted-foreground/60 italic">+{lines.length - 5} more</p>
            )}
          </div>
        )}
        {stripeUrl ? (
          <a
            href={stripeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 w-full py-3 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors mt-2"
            data-testid={`button-back-reward-${reward.title}`}
          >
            Back this reward <ChevronRight className="w-4 h-4" />
          </a>
        ) : (
          <p className="text-xs text-muted-foreground italic">Payment link coming soon</p>
        )}
      </div>
    </div>
  );
}
