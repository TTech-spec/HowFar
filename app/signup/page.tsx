"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthScene, FieldBox, OrDivider, PrimaryButton, SocialButtons } from "@/components/auth/auth-scene";

const schema = z.object({ email: z.email("Enter a valid email address") });

export default function SignUpPage() {
  const router = useRouter();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: "onTouched" });

  return (
    <AuthScene scene="dusk" pill={{ href: "/login", label: "Log in", prompt: "Already have an account?" }} step={1} steps={2} photoLabel="PHOTO: host holding phone, warm light">
      <div className="mb-5 text-center lg:order-1 lg:mb-7">
        <h1 className="text-[30px] font-extrabold tracking-[-0.02em] lg:text-[36px]">Create an account</h1>
        <p className="mt-1 hidden text-sm text-[#6b675c] lg:block">Start booking appointments and hosting calls for free</p>
      </div>
      <div className="lg:order-4">
        <SocialButtons verb="Sign up" />
      </div>
      <div className="my-4 lg:order-3 lg:my-6">
        <OrDivider label="or sign up with email" desktopLabel="or sign up with" />
      </div>
      <form noValidate className="grid gap-3 lg:order-2 lg:gap-4" onSubmit={handleSubmit((v) => router.push(`/signup/details?email=${encodeURIComponent(v.email)}`))}>
        <FieldBox label="Email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" error={formState.errors.email?.message} {...register("email")} />
        <PrimaryButton type="submit">Sign up with email</PrimaryButton>
      </form>
      <p className="mt-4 text-center text-[12.5px] leading-snug text-[#6b675c] lg:order-5">
        By continuing you agree to our{" "}
        <Link href="/privacy?doc=terms" className="font-bold underline">
          terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-bold underline">
          privacy policy
        </Link>
        .
      </p>
    </AuthScene>
  );
}
