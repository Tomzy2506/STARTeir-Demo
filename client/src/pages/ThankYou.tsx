import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Link, useSearch } from "wouter";
import { CheckCircle2, ArrowLeft, Compass } from "lucide-react";
import { usePageMeta } from "@/lib/usePageMeta";

export default function ThankYou() {
  usePageMeta("Thank You for Your Support", "Your payment was processed securely through Stripe. The creator will be in touch with campaign updates and reward details.");
  const search = useSearch();
  const params = new URLSearchParams(search);
  const campaignId = params.get("campaign");

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-24 flex flex-col items-center text-center max-w-xl">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-8">
          <CheckCircle2 className="w-10 h-10 text-primary" />
        </div>

        <h1 className="text-4xl font-display font-bold mb-4">Thank you for your support!</h1>
        <p className="text-lg text-muted-foreground mb-3 leading-relaxed">
          Your payment was processed securely through Stripe.
        </p>
        <p className="text-base text-muted-foreground mb-10 leading-relaxed">
          The creator will be in touch with updates on the campaign and details about your reward. Keep an eye on your email inbox.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
          {campaignId && (
            <Link href={`/project/${campaignId}`}>
              <Button variant="outline" className="w-full sm:w-auto gap-2" data-testid="button-back-to-campaign">
                <ArrowLeft className="w-4 h-4" /> Back to campaign
              </Button>
            </Link>
          )}
          <Link href="/discover">
            <Button className="w-full sm:w-auto gap-2" data-testid="button-discover-more">
              <Compass className="w-4 h-4" /> Discover more campaigns
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
