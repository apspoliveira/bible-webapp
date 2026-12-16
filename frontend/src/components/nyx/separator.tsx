// @ts-nocheck
import { cn } from "@/lib/utils";

export function Separator({ className, orientation = "horizontal", ...props }: { className?: string; orientation?: "horizontal" | "vertical" }) {
  return <div role="separator" className={cn(orientation === "vertical" ? "h-full w-px" : "h-px w-full", "bg-current/20", className)} {...props} />;
}
