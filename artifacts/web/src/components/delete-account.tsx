import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useDeleteAccount } from "@workspace/api-client-react";
import { Field } from "@/components/hr";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { errMsg } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const preview = import.meta.env.VITE_LOCAL_PREVIEW === "1";

/** Permanent deletion, behind a typed confirmation. */
export function DeleteAccount() {
  const del = useDeleteAccount();
  const { toast } = useToast();
  const [typed, setTyped] = useState("");
  const run = () =>
    del.mutate(undefined, {
      // The session is gone, so reload from the start instead of keeping stale data on screen.
      onSuccess: () => window.location.assign(import.meta.env.BASE_URL),
      onError: (e) => toast({ title: "Could not delete your account", description: errMsg(e) }),
    });
  return (
    <Card className="border-[#FECDD3] p-6" data-testid="card-delete-account">
      <h2 className="text-[15px] font-medium">Delete account</h2>
      <p className="mt-1 text-[12.5px] text-dim">Removes your profile, CVs, matches, applications, drafts and portfolio for good. This cannot be undone.</p>
      <AlertDialog onOpenChange={() => setTyped("")}>
        <AlertDialogTrigger asChild>
          <Button variant="outline" size="sm" className="mt-4 text-[#BE123C]" disabled={preview} data-testid="button-delete-account"><Trash2 /> Delete my account</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete everything?</AlertDialogTitle>
            <AlertDialogDescription>Your sign-in and all your data are removed right away. There is no backup to restore from.</AlertDialogDescription>
          </AlertDialogHeader>
          <Field label="Type DELETE to confirm"><Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" data-testid="input-confirm-delete" /></Field>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my account</AlertDialogCancel>
            <Button variant="destructive" disabled={typed.trim() !== "DELETE" || del.isPending} onClick={run} data-testid="button-confirm-delete-account">{del.isPending ? "Deleting…" : "Delete account"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {preview && <p className="mt-2 text-[12px] text-dim">Turned off in the local demo.</p>}
    </Card>
  );
}
