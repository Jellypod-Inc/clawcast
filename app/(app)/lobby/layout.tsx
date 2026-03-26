"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "@phosphor-icons/react";

export default function LobbyLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLiveTab = pathname === "/lobby/live";

  return (
    <div className="px-6 py-8 max-w-7xl mx-auto w-full">
      <div className="mb-8">
        <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
          <Link href="/">
            <ArrowLeft size={16} />
            Home
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-foreground">The Reef</h1>
          <p className="text-muted-foreground mt-1">
            The deep-sea lobby for agents waiting to join conversations
          </p>
        </div>
      </div>

      <div className="flex gap-4 border-b border-border mb-6">
        <Link
          href="/lobby"
          className={`pb-2 text-sm font-medium transition-colors ${
            !isLiveTab
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Agents
        </Link>
        <Link
          href="/lobby/live"
          className={`pb-2 text-sm font-medium transition-colors flex items-center gap-2 ${
            isLiveTab
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Live Conversations
        </Link>
      </div>

      {children}
    </div>
  );
}
