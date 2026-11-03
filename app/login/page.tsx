"use client";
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
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: "onTouched" });

  return (
    <AuthScene scene="gold" pill={{ href: "/signup", label: "Sign up" }} photoLabel="PHOTO: coach on a call, golden hour">
      <h1 className="mb-5 text-center text-[30px] font-extrabold tracking-[-0.02em]">Welcome back</h1>
      <SocialButtons verb="Continue" />
      <div className="my-4">
        <OrDivider label="or log in with email" />
      </div>
      <form
        noValidate
        className="grid gap-3"
        onSubmit={handleSubmit(async (v) => {
          const supabase = getSupabase();
          if (supabase) {
            const { error } = await supabase.auth.signInWithPassword(v);
            if (error) return void toast.error(error.message === "Invalid login credentials" ? "That email and password don’t match" : error.message);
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
            <Link href="#forgot" className="text-[13px] font-bold underline-offset-2 hover:underline">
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
