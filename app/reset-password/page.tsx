"use client";
import { FriendlyFace } from "@/components/ui/friendly-face";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { AuthScene, FieldBox, PrimaryButton } from "@/components/auth/auth-scene";

const schema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" });

export default function ResetPasswordPage() {
  const router = useRouter();
  const [state, setState] = React.useState<"checking" | "ready" | "expired">("checking");
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: "onTouched" });

  // The email link signs the person in for this one step (via /auth/callback).
  React.useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return setState("expired");
    supabase.auth.getUser().then(({ data }) => setState(data.user ? "ready" : "expired"));
  }, []);

  return (
    <AuthScene scene="gold" pill={{ href: "/login", label: "Log in", prompt: "Changed your mind?" }} photoLabel="PHOTO: coach on a call, golden hour" panelTitle="Almost back in" panelText="Choose a new password you’ll remember.">
      {state === "checking" && (
        <p className="flex items-center justify-center gap-2 py-10 text-[#6b675c]">
          <Loader2 className="size-5 animate-spin" /> Checking your link…
        </p>
      )}
      {state === "expired" && (
        <div className="flex flex-col items-center gap-3 text-center">
          <FriendlyFace size={56} />
          <h1 className="text-[28px] font-extrabold tracking-[-0.02em]">This link has expired</h1>
          <p className="text-[15px] text-[#6b675c]">Reset links work once and only for a short time. Ask for a new one.</p>
          <Link href="/forgot-password" className="mt-2 w-full rounded-full bg-[#1c1b17] py-4 text-center text-[17px] font-bold text-[#fdf6e7]">
            Send a new link
          </Link>
        </div>
      )}
      {state === "ready" && (
        <>
          <div className="mb-5 text-center lg:mb-7">
            <h1 className="text-[30px] font-extrabold tracking-[-0.02em] lg:text-[36px]">Set a new password</h1>
            <p className="mt-1 text-sm text-[#6b675c]">At least 8 characters.</p>
          </div>
          <form
            noValidate
            className="grid gap-3 lg:gap-4"
            onSubmit={handleSubmit(async (v) => {
              const { error } = await getSupabase()!.auth.updateUser({ password: v.password });
              if (error) return void toast.error(/different|same/i.test(error.message) ? "Pick a password you haven’t used before." : error.message);
              toast.success("Password changed", { description: "You’re logged in." });
              router.push("/dashboard");
            })}
          >
            <FieldBox label="New password" type="password" autoComplete="new-password" error={formState.errors.password?.message} {...register("password")} />
            <FieldBox label="Type it again" type="password" autoComplete="new-password" error={formState.errors.confirm?.message} {...register("confirm")} />
            <PrimaryButton type="submit" loading={formState.isSubmitting}>
              Save new password
            </PrimaryButton>
          </form>
        </>
      )}
    </AuthScene>
  );
}
