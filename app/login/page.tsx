"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const schema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});

export default function LoginPage() {
  const router = useRouter();
  const [show, setShow] = React.useState(false);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  async function onSubmit() {
    await new Promise((r) => setTimeout(r, 700));
    router.push("/dashboard");
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/">
          <Logo />
        </Link>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="m-auto w-full max-w-sm py-10">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to manage your bookings, meetings and payments.</p>

          <div className="mt-6 grid gap-2">
            <Button variant="outline" size="lg" onClick={() => router.push("/dashboard")}>
              <span className="font-bold text-info">G</span> Continue with Google
            </Button>
            <Button variant="outline" size="lg" onClick={() => router.push("/dashboard")}>
              <span className="grid grid-cols-2 gap-px">
                <span className="size-1.5 bg-[#f25022]" />
                <span className="size-1.5 bg-[#7fba00]" />
                <span className="size-1.5 bg-[#00a4ef]" />
                <span className="size-1.5 bg-[#ffb900]" />
              </span>
              Continue with Microsoft
            </Button>
          </div>
          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" /> or <Separator className="flex-1" />
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4" noValidate>
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="email" inputMode="email" placeholder="you@church.org" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Password</FormLabel>
                      <a href="#" className="text-xs text-primary hover:underline">
                        Forgot password?
                      </a>
                    </div>
                    <div className="relative">
                      <FormControl>
                        <Input type={show ? "text" : "password"} autoComplete="current-password" className="pr-10" {...field} />
                      </FormControl>
                      <button type="button" onClick={() => setShow(!show)} className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground" aria-label={show ? "Hide password" : "Show password"}>
                        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button size="lg" type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Loader2 className="animate-spin" />} Sign in
              </Button>
            </form>
          </Form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to HowFar?{" "}
            <Link href="/onboarding" className="font-medium text-primary hover:underline">
              Create a workspace
            </Link>
          </p>
        </motion.div>
      </div>
      <div className="relative hidden overflow-hidden bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-end">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-accent/30 blur-3xl" />
        <blockquote className="relative max-w-md text-2xl leading-snug font-medium">
          &ldquo;We used to take attendance on paper and chase transfers on WhatsApp. Now Sunday runs itself.&rdquo;
        </blockquote>
        <p className="relative mt-4 text-primary-foreground/80">Pastor Grace, Church Admin across 3 branches</p>
      </div>
    </div>
  );
}
