import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowRight, Zap, Heart, Globe, Info } from "lucide-react";
import { useCampaigns } from "@/hooks/use-campaigns";
import { CampaignCard } from "@/components/CampaignCard";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { usePageMeta } from "@/lib/usePageMeta";

interface Stats {
  liveProjects: number;
  totalFunded: number;
  totalBackers: number;
}

export default function Home() {
  usePageMeta("Fund the Future of Creativity & Tech", "STARTeir connects Irish creators with supporters. Discover and back innovative campaigns across fashion, technology, art, and more.");
  const { data: campaigns, isLoading } = useCampaigns();
  const { data: stats } = useQuery<Stats>({
    queryKey: ["/api/stats"],
    staleTime: 30_000,
  });

  const featuredCampaigns = campaigns?.slice(0, 3) || [];

  const formatCurrency = (n: number) => {
    if (n === 0) return "€0";
    if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `€${(n / 1_000).toFixed(1)}k`;
    return `€${n.toLocaleString()}`;
  };

  const statItems = [
    { label: "Total Funded",   value: formatCurrency(stats?.totalFunded ?? 0),      icon: Zap },
    { label: "Live Projects",  value: String(stats?.liveProjects ?? 0),              icon: Globe },
    { label: "Backers",        value: String(stats?.totalBackers ?? 0),              icon: Heart },
  ];

  return (
    <div className="min-h-screen bg-background font-sans">
      <Navbar />

      {/* Hero */}
      <section className="relative pt-20 pb-32 overflow-hidden">
        <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-[600px] h-[600px] bg-primary/10 rounded-full blur-3xl -z-10" />
        <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 w-[500px] h-[500px] bg-accent/10 rounded-full blur-3xl -z-10" />

        <div className="container mx-auto px-4 text-center max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              Pilot Platform — First campaigns now live
            </div>

            <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight mb-6 leading-[1.1]">
              Fund the Future of <br className="hidden md:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">Creativity & Tech</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              STARTeir connects visionaries with supporters. Join a community that brings bold ideas to life, one project at a time.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/discover">
                <Button size="lg" className="h-14 px-8 rounded-full text-base shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all w-full sm:w-auto">
                  Explore Projects <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
              <Link href="/start">
                <Button variant="outline" size="lg" className="h-14 px-8 rounded-full text-base border-2 w-full sm:w-auto hover:bg-muted/50">
                  Start a Campaign
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Stats */}
      <section className="py-12 border-y bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-3 gap-8 text-center max-w-2xl mx-auto">
            {statItems.map((stat, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <stat.icon className="w-6 h-6 text-primary mb-1 opacity-80" />
                <h3 className="text-3xl font-display font-bold text-foreground">{stat.value}</h3>
                <p className="text-sm text-muted-foreground font-medium uppercase tracking-wide">{stat.label}</p>
              </div>
            ))}
          </div>
          {/* Pilot notice */}
          <div className="flex items-center justify-center gap-2 mt-6 text-xs text-muted-foreground">
            <Info className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Payments are processed securely by Stripe. STARTeir does not currently hold campaign funds.</span>
          </div>
        </div>
      </section>

      {/* Featured Projects */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="text-3xl font-display font-bold mb-2">Featured Projects</h2>
              <p className="text-muted-foreground">Hand-picked campaigns worthy of your attention.</p>
            </div>
            <Link href="/discover">
              <Button variant="link" className="text-primary hover:text-primary/80">View all projects &rarr;</Button>
            </Link>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-3 gap-8">
              {[1, 2, 3].map(i => <div key={i} className="h-[400px] rounded-2xl bg-muted animate-pulse" />)}
            </div>
          ) : featuredCampaigns.length > 0 ? (
            <div className="grid md:grid-cols-3 gap-8">
              {featuredCampaigns.map(campaign => <CampaignCard key={campaign.id} campaign={campaign} />)}
            </div>
          ) : (
            <div className="col-span-3 text-center py-20 bg-muted/30 rounded-3xl border border-dashed">
              <Globe className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
              <h3 className="text-xl font-medium text-muted-foreground mb-2">No live campaigns yet</h3>
              <p className="text-sm text-muted-foreground mb-6">Be the first creator to launch on STARTeir.</p>
              <Link href="/start">
                <Button>Start a Campaign</Button>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-foreground text-background relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px] pointer-events-none" />
        <div className="container mx-auto px-4 relative z-10 text-center max-w-3xl">
          <h2 className="text-3xl md:text-5xl font-display font-bold mb-6 text-background">Ready to bring your idea to life?</h2>
          <p className="text-lg text-background/70 mb-10 leading-relaxed">
            STARTeir is launching its first pilot campaigns. Submit yours for review and be part of something new.
          </p>
          <Link href="/start">
            <Button size="lg" className="h-14 px-8 rounded-full text-base bg-white text-foreground hover:bg-white/90 shadow-2xl shadow-white/10">
              Start Your Journey
            </Button>
          </Link>
        </div>
      </section>

      <footer className="py-12 border-t bg-muted/20">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} STARTeir. Pilot Platform.</p>
        </div>
      </footer>
    </div>
  );
}
