"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Clock, Globe, MapPin, Star, Video } from "lucide-react";
import { loadPublicHost, type PublicHost } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { stagger, fadeUp } from "@/lib/motion";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PublicFooter } from "@/components/public-header";

export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [host, setHost] = React.useState<PublicHost | null | undefined>(undefined);
  React.useEffect(() => {
    loadPublicHost(username).then(setHost);
  }, [username]);
  if (host === undefined) return <div className="min-h-dvh bg-background" />;
  if (!host)
    return (
      <div className="grid min-h-dvh place-items-center bg-background px-6 text-center">
        <div>
          <h1 className="text-3xl font-extrabold">No one has this link yet</h1>
          <Link href="/signup" className="pressable mt-6 inline-block rounded-full bg-foreground px-6 py-3 font-bold text-background">
            Claim howfar.app/{username}
          </Link>
        </div>
      </div>
    );
  return (
    <div className="min-h-dvh bg-gradient-to-b from-secondary/70 to-background">
      <div className="mx-auto max-w-2xl px-4 pt-10 sm:pt-16">
        <motion.div variants={stagger} initial="hidden" animate="show">
          <motion.div variants={fadeUp} className="flex flex-col items-center text-center">
            {host.avatar ? (
              <img src={host.avatar} alt={host.name} className="size-24 rounded-3xl object-cover shadow-lg ring-4 ring-background" />
            ) : (
              <div className="grid size-24 place-items-center rounded-3xl bg-primary text-3xl font-bold text-primary-foreground shadow-lg ring-4 ring-background">{host.name[0]}</div>
            )}
            <h1 className="mt-4 flex items-center gap-1.5 text-2xl font-semibold tracking-tight">
              {host.name} <BadgeCheck className="size-5 text-primary" />
            </h1>
            {host.live ? (
              host.headline && <p className="mt-1 max-w-md text-[17px] font-semibold text-foreground/80">{host.headline}</p>
            ) : (
              <p className="mt-1 max-w-md text-muted-foreground">Business &amp; career coach. Helping founders in Lagos build calm, profitable companies.</p>
            )}
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
              {!host.live && (
              <>
              <Badge variant="secondary">
                <Star className="fill-current" /> 4.9 · 212 sessions
              </Badge>
              <Badge variant="secondary">
                <Globe /> English, Yorùbá
              </Badge>
              </>
            )}
              {host.live && host.languages && (
                <Badge variant="secondary">
                  <Globe /> {host.languages}
                </Badge>
              )}
              <Badge variant="secondary">
                <MapPin /> {host.timezone}
              </Badge>
            </div>
            {host.bio && <p className="mt-4 max-w-lg text-[15px] leading-relaxed whitespace-pre-line text-muted-foreground">{host.bio}</p>}
            {host.website && /^https?:\/\//.test(host.website) && (
              <a href={host.website} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 text-sm font-bold underline underline-offset-4">
                {host.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
              </a>
            )}
          </motion.div>

          <div className="mt-8 space-y-3">
            {host.events.length === 0 && <p className="text-center text-muted-foreground">Nothing to book yet. Check back soon.</p>}
            {host.events
              .filter((e) => e.active)
              .map((e) => (
                <motion.div key={e.id} variants={fadeUp} whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }}>
                  <Link href={`/book/${host.username}/${e.slug}`}>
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
