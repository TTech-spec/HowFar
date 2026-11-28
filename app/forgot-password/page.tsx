"use client";
import { siteUrl } from "@/lib/site";
import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { AuthScene, FieldBox, PrimaryButton } from "@/components/auth/auth-scene";

const schema = z.object({ email: z.email("Enter a valid email address") });

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const { register, handleSubmit, formState, getValues } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: "onTouched" });

  async function send(email: string) {
    const supabase = getSupabase();
    if (!supabase) return void toast.error("Not connected to the database");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/callback?next=/reset-password` });
    if (error) return void toast.error(/rate|seconds/i.test(error.message) ? "Please wait a minute before asking for another link." : error.message);
    setSentTo(email);
  }

  return (
    <AuthScene scene="gold" pill={{ href: "/login", label: "Log in", prompt: "Remembered it?" }} photoLabel="PHOTO: coach on a call, golden hour" panelTitle="Locked out? No wahala." panelText="We’ll email you a link to set a new password.">
      {sentTo ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-[#e6e6fe]">
            <MailCheck className="size-7" />
          </span>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">Check your email</h1>
          <p className="text-[15px] text-[#67637b]">
            If <b className="text-[#1f1d2b]">{sentTo}</b> has a Zora account, a link to reset your password is on its way. Open it on this device.
          </p>
          <p className="text-[13px] text-[#67637b]">Not there? Check spam, or</p>
          <button onClick={() => send(getValues("email"))} className="text-[14px] font-bold underline underline-offset-2">
            Send the link again
          </button>
          <Link href="/login" className="mt-2 text-[14px] font-bold">
            Back to log in
          </Link>
        </motion.div>
      ) : (
        <>
          <div className="mb-5 text-center lg:mb-7">
            <h1 className="text-[30px] font-bold tracking-[-0.02em] lg:text-[36px]">Forgot your password?</h1>
            <p className="mt-1 text-sm text-[#67637b]">Enter your email and we’ll send you a reset link.</p>
          </div>
          <form noValidate className="grid gap-3 lg:gap-4" onSubmit={handleSubmit((v) => send(v.email))}>
            <FieldBox label="Email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" error={formState.errors.email?.message} {...register("email")} />
            <PrimaryButton type="submit" loading={formState.isSubmitting}>
              Send reset link
            </PrimaryButton>
            <Link href="/login" className="pt-1 text-center text-[14px] font-bold text-[#67637b]">
              Back to log in
            </Link>
          </form>
        </>
      )}
    </AuthScene>
  );
}
