import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  hideTitle,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  hideTitle?: boolean;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-[#0b1020]/40 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out]" />
      <D.Content
        className={cn(
          'fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-border bg-surface p-6 shadow-2xl shadow-black/20 focus:outline-2 focus:outline-transparent data-[state=open]:animate-[pop-in_160ms_ease-out]',
          className,
        )}
      >
        <D.Title className={cn('font-serif text-lg font-semibold', hideTitle && 'sr-only')}>{title}</D.Title>
        {description ? (
          <D.Description className="mt-1.5 text-sm text-muted">{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        {children}
        {!hideTitle && (
          <D.Close asChild>
            <Button variant="ghost" size="icon" className="absolute right-3 top-3 size-8" aria-label="Fechar">
              <X />
            </Button>
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}
