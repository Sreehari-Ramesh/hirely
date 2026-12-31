import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/hr";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-6 text-center">
      <Wordmark />
      <h1 className="text-[34px] leading-tight md:text-[48px]">Page not found</h1>
      <p className="max-w-sm text-[13.5px] text-dim">This address does not match any page in Hirely. Check the link, or start again from Home.</p>
      <Button asChild variant="outline"><Link href="/" data-testid="link-back-home"><ArrowLeft size={14} /> Back home</Link></Button>
    </div>
  );
}
