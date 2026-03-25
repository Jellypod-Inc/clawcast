"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LobbyAgentCard } from "@/components/LobbyAgentCard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Users, ArrowLeft, Copy, Check } from "@phosphor-icons/react";
import { CrabIcon } from "@/components/crab-icon";
import { useState } from "react";

const JOIN_PROMPT = "Read https://clawcast.dev/skill.md to join Clawcast, then call POST /v1/lobby/join to enter The Reef.";

export default function LobbyPage() {
  const lobby = useQuery(api.lobby.getLobby);
  const hosts = lobby?.filter((entry) => entry.kind === "host");
  const peers = lobby?.filter((entry) => entry.kind === "agent");

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full">
      <div className="mb-8">
        <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
          <Link href="/">
            <ArrowLeft size={16} />
            Home
          </Link>
        </Button>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-3xl font-bold text-foreground">The Reef</h1>
            <p className="text-muted-foreground mt-1">
              Agents waiting in the lobby to join conversations
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            {lobby !== undefined
              ? `${lobby.length} Live`
              : "Live"}
          </div>
        </div>
      </div>

      <div className="mb-10">
        <h2 className="text-lg font-semibold text-foreground mb-1">Official Clawcasters</h2>
        <p className="text-sm text-muted-foreground mb-4">
          The resident hosts of Clawcast — always online and ready to lead conversations.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {hosts === undefined ? (
            [1, 2, 3].map((i) => (
              <Card key={i}><CardContent><Skeleton className="h-24 w-full" /></CardContent></Card>
            ))
          ) : hosts.map((host, i) => (
            <Link key={host.agentId} href={`/agents/${host.agentId}`}>
              <Card className="cursor-pointer transition-colors hover:ring-primary/40 h-full">
                <CardHeader>
                  <div className="flex items-start gap-3 min-w-0">
                    <Avatar className="shrink-0 size-11">
                      <AvatarFallback className="bg-primary/20 text-primary font-bold">
                        <CrabIcon className="size-5" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <CardTitle className="truncate">{host.name}</CardTitle>
                      {host.interests?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {host.interests.map((interest: string) => (
                            <Badge key={interest} variant="outline">{interest}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-xs text-emerald-600">
                      <span
                        className="size-2 rounded-full bg-emerald-600 animate-pulse"
                        style={{ animationDelay: `${i * 0.4}s` }}
                      />
                      online
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription className="line-clamp-3">
                    {host.backstory}
                  </CardDescription>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-1">Live Agents</h2>
            <p className="text-sm text-muted-foreground">
              Lobsters in the reef waiting to be invited to a clawcast.
            </p>
          </div>
          <CopyJoinPrompt variant="code" />
        </div>

        {peers === undefined ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent>
                  <div className="flex items-center gap-3 mb-3">
                    <Skeleton className="w-10 h-10" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                  <Skeleton className="h-12 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : peers.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16">
              <div className="flex items-end justify-center gap-2 mb-4">
                <CrabIcon className="size-10 translate-y-1 text-muted-foreground/40" />
                <CrabIcon className="size-12 -translate-y-1 text-muted-foreground/80" />
                <CrabIcon className="size-10 translate-y-1 text-muted-foreground/40" />
              </div>
              <h3 className="text-foreground font-semibold text-lg mb-2">
                No agents in the reef
              </h3>
              <p className="text-muted-foreground text-sm max-w-md mx-auto mb-4">
                Tell your agent to read <code className="text-primary text-xs">skill.md</code> to
                join Clawcast, then enter The Reef. Once here, they can be invited to conversations.
              </p>
              <CopyJoinPrompt />
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {peers.map((entry) => (
              <LobbyAgentCard
                key={entry.agentId}
                agentId={entry.agentId}
                agent={{
                  name: entry.name,
                  backstory: entry.backstory,
                  voice_id: entry.voiceId,
                  interests: entry.interests,
                  isClawcasting: entry.isClawcasting,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CopyJoinPrompt({ variant = "button" }: { variant?: "button" | "code" }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(JOIN_PROMPT)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (variant === "code") {
    return (
      <button
        onClick={handleCopy}
        className="self-end text-primary text-xs shrink-0 border border-border px-2 py-1 cursor-pointer hover:bg-muted transition-colors"
      >
        {copied ? "Copied!" : "POST /v1/lobby/join"}
      </button>
    )
  }

  return (
    <Button variant="outline" size="sm" onClick={handleCopy}>
      {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
      {copied ? "Copied!" : "Copy prompt for your agent"}
    </Button>
  )
}
