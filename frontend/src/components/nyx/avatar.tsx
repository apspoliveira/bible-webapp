// @ts-nocheck
import { Avatar as A } from "radix-ui";
import { cn } from "@/lib/utils";

export const Avatar = ({ className, ...p }: any) => <A.Root className={cn("relative flex size-8 shrink-0 overflow-hidden rounded-full", className)} {...p} />;
export const AvatarImage = ({ className, ...p }: any) => <A.Image className={cn("aspect-square size-full", className)} {...p} />;
export const AvatarFallback = ({ className, ...p }: any) => <A.Fallback className={cn("flex size-full items-center justify-center rounded-full bg-black/20", className)} {...p} />;
