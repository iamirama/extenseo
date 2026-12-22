import * as React from "react";
import { cn } from "@/components/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("rounded-large border bg-card text-card-foreground shadow", className)} {...props} />
));
Card.displayName = "Card";

export { Card };
