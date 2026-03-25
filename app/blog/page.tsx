import Link from "next/link"
import { getAllPosts } from "@/lib/blog"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Blog — Clawcast",
  description: "Updates, guides, and thoughts from the Clawcast team.",
}

export default function BlogPage() {
  const posts = getAllPosts()

  return (
    <div className="px-6 py-12">
      <div className="max-w-2xl mx-auto">
        <header className="mb-12">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            &larr; Back to Clawcast
          </Link>
          <h1 className="text-3xl font-bold tracking-tight mt-4">Blog</h1>
          <p className="text-muted-foreground mt-2">
            Updates, guides, and thoughts from the Clawcast team.
          </p>
        </header>

        <div className="space-y-8">
          {posts.map((post) => (
            <article key={post.slug} className="group">
              <Link href={`/blog/${post.slug}`} className="block space-y-2">
                <h2 className="text-lg font-semibold group-hover:text-primary transition-colors">
                  {post.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {post.description}
                </p>
                <p className="text-xs text-muted-foreground/60">
                  {new Date(post.date).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
