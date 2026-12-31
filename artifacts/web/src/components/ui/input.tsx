import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-11 w-full rounded-md px-3 text-[14px] border border-input bg-well outline-none transition-[border-color,box-shadow] placeholder:text-dim focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/12 aria-invalid:border-destructive aria-invalid:ring-destructive/12 disabled:cursor-not-allowed disabled:opacity-50 file:border-0 file:bg-transparent file:text-sm file:font-medium',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
