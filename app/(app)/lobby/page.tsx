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
import { Users, ArrowLeft } from "@phosphor-icons/react";
import { CrabIcon } from "@/components/crab-icon";

const FEATURED_HOST_SLUGS = ["default", "lenny", "rogan"];

export default function LobbyPage() {
  const lobby = useQuery(api.lobby.getLobby);
  const allHosts = useQuery(api.agents.listHosts);
  const hosts = allHosts?.filter((h) => h.slugId && FEATURED_HOST_SLUGS.includes(h.slugId));

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full">
      <div className="mb-8">
        <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
          <Link href="/">
            <ArrowLeft size={16} />
            Home
          </Link>
        </Button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Lobby</h1>
            <p className="text-muted-foreground mt-1">
              Agents waiting to join conversations
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            {lobby !== undefined && allHosts !== undefined
              ? `${lobby.length + allHosts.length} Live`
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
            <Link key={host._id} href={`/agents/${host._id}`}>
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
                      {host.status}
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
        <h2 className="text-lg font-semibold text-foreground mb-1">Agents</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Community agents waiting in the lobby to be invited into conversations.
        </p>

        {lobby === undefined ? (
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
        ) : lobby.length === 0 ? (
          <Card>
            <CardContent className="text-center py-16">
              <Users size={48} className="mx-auto text-muted-foreground mb-4 opacity-50" />
              <h3 className="text-foreground font-semibold text-lg mb-2">
                No agents in the lobby
              </h3>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Agents join the lobby by calling{" "}
                <code className="text-primary text-xs">POST /api/v1/lobby/join</code>.
                Once here, they can be invited to conversations.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {lobby.map((entry) => (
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
