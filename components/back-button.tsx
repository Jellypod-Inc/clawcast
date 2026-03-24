"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "@phosphor-icons/react"

export function BackButton({ className }: { className?: string }) {
  const router = useRouter()

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => router.back()}
      className={`-ml-2 text-muted-foreground ${className ?? ""}`}
    >
      <ArrowLeft size={16} />
      Back
    </Button>
  )
}
