"use client";

import * as Toast from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { useToast } from "@/lib/use-toast";
import { cn } from "@/lib/utils";

export function Toaster() {
  const { toasts } = useToast();

  return (
    <Toast.Provider swipeDirection="right">
      {toasts.map(({ id, title, description, variant }) => (
        <Toast.Root
          key={id}
          className={cn(
            "flex items-start gap-4 rounded-xl border p-4 shadow-lg bg-white",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[swipe=end]:animate-out data-[state=closed]:fade-out-80",
            "data-[state=open]:slide-in-from-top-full data-[state=open]:sm:slide-in-from-bottom-full",
            variant === "destructive" && "border-red-200 bg-red-50"
          )}
        >
          <div className="flex-1">
            {title && (
              <Toast.Title className="text-sm font-semibold text-gray-900">
                {title}
              </Toast.Title>
            )}
            {description && (
              <Toast.Description className="mt-1 text-sm text-gray-500">
                {description}
              </Toast.Description>
            )}
          </div>
          <Toast.Close className="rounded-md p-1 text-gray-400 hover:text-gray-600">
            <X className="h-4 w-4" />
          </Toast.Close>
        </Toast.Root>
      ))}
      <Toast.Viewport className="fixed bottom-0 right-0 z-50 flex flex-col gap-2 p-4 sm:max-w-sm" />
    </Toast.Provider>
  );
}
