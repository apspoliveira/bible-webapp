// @ts-nocheck
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Small label used by the Nyx UI demos (shadcn's Badge, simplified). */
export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium", className)} {...props} />;
}
