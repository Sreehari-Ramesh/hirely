import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border text-[13.5px] font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'border-primary bg-primary text-primary-foreground hover:bg-primary/85',
        success: 'border-ok-fill bg-ok-fill text-white hover:bg-ok-fill/85',
        destructive: 'border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/85',
        dark: 'border-foreground bg-foreground text-background hover:bg-foreground/85',
        outline: 'border-input bg-transparent text-foreground hover:bg-well',
        secondary: 'border-transparent bg-track text-foreground hover:bg-track/70',
        ghost: 'border-transparent text-soft hover:bg-foreground/8 hover:text-foreground',
        link: 'border-transparent text-brand underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-[38px] px-3.5 max-lg:min-h-11',
        sm: "h-8 gap-1.5 rounded-md px-2.5 text-[12.5px] max-lg:min-h-9 [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-[46px] rounded-lg px-5.5 text-[15px]',
        icon: 'size-[38px] max-lg:size-11',
        'icon-sm': "size-8 rounded-md max-lg:size-9 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        type={asChild ? type : (type ?? 'button')}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
