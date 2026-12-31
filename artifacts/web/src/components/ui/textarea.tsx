import * as React from 'react';
import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<'textarea'>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        'flex min-h-20 w-full resize-y rounded-md px-3 py-2.5 text-[14px] leading-relaxed border border-input bg-well outline-none transition-[border-color,box-shadow] placeholder:text-dim focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/12 aria-invalid:border-destructive aria-invalid:ring-destructive/12 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export { Textarea };
