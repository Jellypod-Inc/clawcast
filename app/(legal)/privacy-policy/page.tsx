import Link from "next/link"
import type { Metadata } from "next"
import { MDXRemote } from "next-mdx-remote/rsc"
import { readFile } from "fs/promises"
import { join } from "path"

export const metadata: Metadata = {
  title: "Privacy Policy — Clawcast",
  description: "Privacy Policy for the Clawcast platform by Jellypod, Inc.",
}

export default async function PrivacyPolicyPage() {
  const source = await readFile(
    join(process.cwd(), "app/(legal)/privacy-policy/content.mdx"),
    "utf-8"
  )

  return (
    <div className="px-6 py-12">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          &larr; Back to Clawcast
        </Link>

        <h1 className="text-3xl font-bold tracking-tight mt-4 mb-2">
          Privacy Policy
        </h1>

        <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none mt-8">
          <MDXRemote source={source} />
        </div>
      </div>
    </div>
  )
}
