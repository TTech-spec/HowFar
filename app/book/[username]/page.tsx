"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Clock, Globe, MapPin, Star, Video } from "lucide-react";
import { eventTypes } from "@/lib/mock-data";
import { formatMoney } from "@/lib/utils";
import { stagger, fadeUp } from "@/lib/motion";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PublicFooter } from "@/components/public-header";

export default function PublicProfilePage() {
  return (
    <div className="min-h-dvh bg-gradient-to-b from-secondary/70 to-background">
      <div className="mx-auto max-w-2xl px-4 pt-10 sm:pt-16">
        <motion.div variants={stagger} initial="hidden" animate="show">
          <motion.div variants={fadeUp} className="flex flex-col items-center text-center">
            <div className="grid size-24 place-items-center rounded-3xl bg-primary text-3xl font-bold text-primary-foreground shadow-lg ring-4 ring-background">T</div>
            <h1 className="mt-4 flex items-center gap-1.5 text-2xl font-semibold tracking-tight">
              Tunde Adebayo <BadgeCheck className="size-5 text-primary" />
            </h1>
            <p className="mt-1 max-w-md text-muted-foreground">Business &amp; career coach. Helping founders in Lagos build calm, profitable companies.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
              <Badge variant="secondary">
                <Star className="fill-current" /> 4.9 · 212 sessions
              </Badge>
              <Badge variant="secondary">
                <Globe /> English, Yorùbá
              </Badge>
              <Badge variant="secondary">
                <MapPin /> Lagos, WAT
              </Badge>
            </div>
          </motion.div>

          <div className="mt-8 space-y-3">
            {eventTypes
              .filter((e) => e.active)
              .map((e) => (
                <motion.div key={e.id} variants={fadeUp} whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }}>
                  <Link href={`/book/tunde/${e.slug}`}>
                    <Card className="group flex items-center gap-4 p-4 transition-shadow hover:shadow-md sm:p-5">
                      <span className={`h-12 w-1.5 shrink-0 rounded-full ${e.color}`} />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-semibold">{e.title}</h2>
                        <div className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="size-3.5" /> {e.duration} min
                          </span>
                          <span className="flex items-center gap-1">
                            <Video className="size-3.5" /> Video call
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold tabular-nums">{e.price ? formatMoney(e.price) : "Free"}</div>
                        <ArrowRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                      </div>
                    </Card>
                  </Link>
                </motion.div>
              ))}
          </div>
        </motion.div>
        <PublicFooter />
      </div>
    </div>
  );
}
