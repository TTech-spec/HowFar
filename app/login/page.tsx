"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { AuthScene, FieldBox, OrDivider, PrimaryButton, SocialButtons } from "@/components/auth/auth-scene";

const schema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(8, "Your password has at least 8 characters"),
});

export default function LoginPage() {
  const router = useRouter();
  // Errors handed back from an email or Google link (e.g. an expired link).
  React.useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err)
      toast.error(/verifier|PKCE/i.test(err) ? "Sign-in couldn’t finish" : "That link didn’t work", {
        description: /verifier|PKCE/i.test(err)
          ? "It started in one browser and came back in another. Open Zora in Safari or Chrome itself (not inside another app) and try again, or use your email and password."
          : /expired|invalid/i.test(err)
            ? "It may have expired. Ask for a new one."
            : err,
        duration: 12000,
      });
  }, []);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: "onTouched" });

  return (
    <AuthScene scene="gold" pill={{ href: "/signup", label: "Sign up", prompt: "New to Zora?" }} photoLabel="PHOTO: coach on a call, golden hour" panelTitle="Pick up your calls where you left off" panelText="Your voice chats, conference calls and booked appointments are waiting.">
      <div className="mb-5 text-center lg:order-1 lg:mb-7">
        <h1 className="text-[30px] font-bold tracking-[-0.02em] lg:text-[36px]">Welcome back</h1>
        <p className="mt-1 hidden text-sm text-[#67637b] lg:block">Log in to your Zora account</p>
      </div>
      <div className="lg:order-4">
        <SocialButtons verb="Continue" />
      </div>
      <div className="my-4 lg:order-3 lg:my-6">
        <OrDivider label="or log in with email" desktopLabel="or log in with" />
      </div>
      <form
        noValidate
        className="grid gap-3 lg:order-2 lg:gap-4"
        onSubmit={handleSubmit(async (v) => {
          const supabase = getSupabase();
          if (supabase) {
            const { error } = await supabase.auth.signInWithPassword(v);
            if (error)
              return void toast.error(
                error.message === "Invalid login credentials" ? "That email and password don’t match" : /not confirmed/i.test(error.message) ? "Confirm your email first" : error.message,
                /not confirmed/i.test(error.message) ? { description: "Tap the link we emailed you when you signed up. Check Spam too." } : undefined
              );
          } else {
            await new Promise((r) => setTimeout(r, 500));
          }
          const next = new URLSearchParams(window.location.search).get("next");
          router.push(next?.startsWith("/") ? next : "/dashboard");
        })}
      >
        <FieldBox label="Email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" error={formState.errors.email?.message} {...register("email")} />
        <FieldBox
          label="Password"
          type="password"
          autoComplete="current-password"
          error={formState.errors.password?.message}
          trailing={
            <Link href="/forgot-password" className="text-[13px] font-bold underline-offset-2 hover:underline">
              Forgot?
            </Link>
          }
          {...register("password")}
        />
        <PrimaryButton type="submit" loading={formState.isSubmitting}>
          Log in
        </PrimaryButton>
      </form>
    </AuthScene>
  );
}
