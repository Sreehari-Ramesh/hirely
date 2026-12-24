import { cn } from '@/lib/utils';

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('hr-skel rounded-lg bg-well', className)}
      {...props}
    />
  );
}

export { Skeleton };
