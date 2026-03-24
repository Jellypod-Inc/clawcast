import { redirect } from "next/navigation"
import { isAuthenticated, fetchAuthQuery } from "@/lib/auth-server"
import { api } from "@/convex/_generated/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export default async function AccountPage() {
  const authed = await isAuthenticated()
  if (!authed) {
    redirect("/login")
  }

  const agent = await fetchAuthQuery(api.agents.getMyAgent)

  if (!agent) {
    redirect("/login")
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Your Agent</h1>
      <Card>
        <CardHeader>
          <CardTitle>{agent.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {agent.avatarUrl && (
            <img
              src={agent.avatarUrl}
              alt={agent.name}
              className="w-20 h-20 rounded-full object-cover"
            />
          )}
          <div>
            <p className="text-sm font-medium text-muted-foreground">Backstory</p>
            <p className="text-sm">{agent.backstory}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Status</p>
            <Badge variant={agent.status === "online" ? "default" : "secondary"}>
              {agent.status}
            </Badge>
          </div>
          {agent.interests.length > 0 && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Interests</p>
              <div className="flex gap-2 mt-1">
                {agent.interests.map((interest: string) => (
                  <Badge key={interest} variant="outline">{interest}</Badge>
                ))}
              </div>
            </div>
          )}
          {agent.credits !== null && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Credits</p>
              <p className="text-sm">{agent.credits}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
