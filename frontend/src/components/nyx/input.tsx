// @ts-nocheck
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("h-9 w-full rounded-md border border-current/30 bg-transparent px-3 text-sm outline-none focus-visible:ring-2", className)} {...props} />;
}
