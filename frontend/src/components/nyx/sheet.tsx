// @ts-nocheck
import * as React from "react";
import { Dialog } from "radix-ui";
import { cn } from "@/lib/utils";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export function SheetContent({ className, side = "left", children, ...props }: any) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <Dialog.Content className={cn("fixed z-50 h-full w-72 bg-base-100 p-4 shadow-xl", side === "right" ? "right-0 top-0" : "left-0 top-0", className)} {...props}>
        <Dialog.Title className="sr-only">Painel</Dialog.Title>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
