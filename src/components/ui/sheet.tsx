"use client";

import * as React from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: "right" | "left" | "bottom" | "center";
  className?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const SIDES = {
  right:
    "inset-y-0 right-0 h-dvh w-full max-w-md data-[state=open]:animate-[sheet-in-right_.28s_ease-out]",
  left: "inset-y-0 left-0 h-dvh w-full max-w-sm data-[state=open]:animate-[sheet-in-left_.28s_ease-out]",
  bottom:
    "inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-lg data-[state=open]:animate-[sheet-in-bottom_.28s_ease-out]",
  center:
    "top-1/2 left-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-lg data-[state=open]:animate-[fade-in_.2s_ease-out]",
};

/** Accessible drawer / dialog (focus trap, Escape, scroll lock) built on Radix Dialog. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  side = "right",
  className,
  children,
  footer,
}: SheetProps) {
  // The sheet is opened from state rather than a Dialog.Trigger, so Radix does not know
  // where focus came from. Remember the opener and hand focus back to it on close.
  const opener = React.useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-wine/45 fixed inset-0 z-50 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={description ? undefined : undefined}
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            if (opener.current?.isConnected) {
              event.preventDefault();
              opener.current.focus();
            }
          }}
          className={cn(
            "bg-background shadow-soft fixed z-50 flex flex-col outline-none",
            SIDES[side],
            className,
          )}
        >
          <div className="border-border flex items-start justify-between gap-4 border-b px-5 py-4">
            <div>
              <Dialog.Title className="font-display text-wine text-2xl">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="text-muted mt-0.5 text-sm">
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close
              className="text-wine hover:bg-blush-soft -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer && (
            <div className="border-border bg-surface pb-safe border-t px-5 py-4">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
