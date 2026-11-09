"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Eye, EyeOff, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { AuthScene, FieldBox, PrimaryButton } from "@/components/auth/auth-scene";

const codes = [
  { code: "+234", flag: "🇳🇬", label: "Nigeria" },
  { code: "+233", flag: "🇬🇭", label: "Ghana" },
  { code: "+254", flag: "🇰🇪", label: "Kenya" },
  { code: "+27", flag: "🇿🇦", label: "South Africa" },
];

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name").refine((v) => v.includes(" "), "Add your first and last name"),
  email: z.email("Enter a valid email address"),
  dial: z.string(),
  phone: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^0?\d{9,10}$/, "Enter a valid phone number, e.g. 803 123 4567")),
  password: z.string().min(8, "Use at least 8 characters"),
});
type Values = z.input<typeof schema>;

export default function SignUpDetailsPage() {
  const router = useRouter();
  const [show, setShow] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const { register, handleSubmit, formState, setValue } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", dial: "+234", phone: "", password: "" },
  });
  React.useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("email");
    if (e) setValue("email", e);
  }, [setValue]);

  return (
    <AuthScene panelTitle="Almost there" panelText="We use your phone number for WhatsApp and SMS reminders before every call and appointment." scene="dusk" pill={{ href: "/login", label: "Log in", prompt: "Already have an account?" }} step={2} steps={2} photoLabel="PHOTO: host holding phone, warm light">
      {sentTo ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-[#f7d21e] text-[#1c1b17]"><MailCheck className="size-8" /></span>
          <h1 className="text-[28px] font-extrabold tracking-[-0.02em]">Check your email</h1>
          <p className="max-w-xs text-[15px] text-[#6b675c]">
            We sent a link to <b className="text-[#1c1b17]">{sentTo}</b>. Tap it to confirm your email and finish setting up.
          </p>
          <p className="max-w-xs text-[13px] text-[#6b675c]">Can’t see it? Check Spam or Promotions. It can take a minute.</p>
          <button onClick={() => setSentTo(null)} className="mt-2 text-sm font-bold underline underline-offset-4">Use a different email</button>
        </div>
      ) : (
      <>
      <Link href="/signup" aria-label="Back" className="absolute top-4 left-4 lg:top-8 lg:left-auto lg:right-8 grid size-10 place-items-center rounded-full transition-colors hover:bg-black/5">
        <ArrowLeft className="size-5" />
      </Link>
      <h1 className="text-center text-[30px] font-extrabold tracking-[-0.02em]">Tell us about you</h1>
      <p className="mb-5 text-center text-[15px] text-[#6b675c]">We use these for your bookings and reminders.</p>
      <form
        noValidate
        className="grid gap-3"
        onSubmit={handleSubmit(async (raw) => {
          const v = schema.parse(raw);
          const phone = `${v.dial}${v.phone.replace(/^0/, "")}`;
          const supabase = getSupabase();
          if (supabase) {
            try {
              sessionStorage.setItem("hf-first-name", v.name.split(" ")[0]);
            } catch {}
            // HowFar emails a confirmation link; the account works once it's clicked.
            const res = await fetch("/api/signup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: v.email, password: v.password, full_name: v.name, phone }),
            });
            if (res.ok) {
              setSentTo(v.email);
              return;
            } else if (res.status === 503) {
              // HowFar email not set up yet: Supabase sends the confirmation link itself.
              const { data, error } = await supabase.auth.signUp({
                email: v.email,
                password: v.password,
                options: { data: { full_name: v.name, phone }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding` },
              });
              if (error) return void toast.error(error.message);
              if (!data.session) {
                setSentTo(v.email);
                return;
              }
            } else {
              const out = await res.json().catch(() => ({}));
              return void toast.error(out?.error?.message ?? "Couldn’t create your account");
            }
          } else {
            await new Promise((r) => setTimeout(r, 500));
          }
          try {
            sessionStorage.setItem("hf-first-name", v.name.split(" ")[0]);
          } catch {}
          router.push("/onboarding");
        })}
      >
        <FieldBox label="Full name" autoComplete="name" placeholder="Amina Bello" error={formState.errors.name?.message} {...register("name")} />
        <FieldBox label="Email" type="email" autoComplete="email" inputMode="email" error={formState.errors.email?.message} {...register("email")} />
        <FieldBox
          label="Phone number (for WhatsApp & SMS)"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="803 123 4567"
          error={formState.errors.phone?.message}
          leading={
            <select aria-label="Country code" {...register("dial")} className="rounded-lg bg-[#f1ede2] px-2 py-1 text-[16px] font-bold outline-none">
              {codes.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code}
                </option>
              ))}
            </select>
          }
          {...register("phone")}
        />
        <FieldBox
          label="Create a password"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          error={formState.errors.password?.message ?? undefined}
          trailing={
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="-my-1">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
          {...register("password")}
        />
        <PrimaryButton type="submit" loading={formState.isSubmitting}>
          Create account
        </PrimaryButton>
      </form>
      </>
      )}
    </AuthScene>
  );
}
