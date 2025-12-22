import { Link } from "wouter";
import { type Campaign } from "@shared/schema";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Clock, TrendingUp } from "lucide-react";

interface CampaignCardProps {
  campaign: Campaign;
}

export function CampaignCard({ campaign }: CampaignCardProps) {
  const percentFunded = Math.min(Math.round((campaign.currentAmount / campaign.goalAmount) * 100), 100);
  
  return (
    <Link href={`/project/${campaign.id}`} className="block h-full group">
      <Card className="h-full overflow-hidden border-border/60 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 flex flex-col">
        <div className="aspect-video relative overflow-hidden bg-muted">
          {campaign.imageUrl ? (
            <img 
              src={campaign.imageUrl} 
              alt={campaign.title} 
              className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-primary/5 text-primary/30">
              <TrendingUp className="w-12 h-12" />
            </div>
          )}
          <Badge className="absolute top-3 left-3 bg-white/90 text-foreground hover:bg-white backdrop-blur-sm shadow-sm">
            {campaign.category}
          </Badge>
        </div>
        
        <CardHeader className="pb-2">
          <h3 className="font-display font-bold text-xl leading-tight group-hover:text-primary transition-colors line-clamp-1">
            {campaign.title}
          </h3>
        </CardHeader>
        
        <CardContent className="flex-grow pb-4">
          <p className="text-muted-foreground text-sm line-clamp-2">
            {campaign.description}
          </p>
        </CardContent>
        
        <CardFooter className="block pt-0 pb-6 border-t border-border/30 mt-auto bg-muted/20">
          <div className="pt-4 space-y-3">
            <div className="flex justify-between items-end text-sm">
              <div>
                <span className="font-bold text-lg text-primary block">
                  ${campaign.currentAmount.toLocaleString()}
                </span>
                <span className="text-muted-foreground text-xs">raised of ${campaign.goalAmount.toLocaleString()}</span>
              </div>
              <span className="font-bold text-foreground">{percentFunded}%</span>
            </div>
            <Progress value={percentFunded} className="h-2 bg-primary/10" indicatorClassName="bg-primary" />
            <div className="flex items-center gap-1 text-xs text-muted-foreground pt-1">
              <Clock className="w-3 h-3" />
              <span>30 days left</span>
            </div>
          </div>
        </CardFooter>
      </Card>
    </Link>
  );
}
