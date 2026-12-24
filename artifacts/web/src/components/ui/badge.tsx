import * as React from 'react';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2 py-[3px] text-[12px] font-medium leading-4 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-[#F1F5F9] text-[#334155]',
        info: 'bg-accent text-accent-foreground',
        success: 'bg-mint-soft text-[#047857]',
        warning: 'bg-[#FEF3C7] text-[#92400E]',
        destructive: 'bg-[#FFE4E9] text-[#BE123C]',
        outline: 'border-border text-foreground',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
