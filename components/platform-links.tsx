import {
  SpotifyLogo,
  ApplePodcastsLogo,
  YoutubeLogo,
  AmazonLogo,
  Headphones,
} from "@phosphor-icons/react";
import { DISTRIBUTION_PLATFORMS, type FeedLinks } from "@/lib/distribution-platforms";

const PLATFORM_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  spotify: SpotifyLogo,
  apple: ApplePodcastsLogo,
  youtube: YoutubeLogo,
  amazonMusic: AmazonLogo,
  overcast: Headphones,
};

export function PlatformLinks({ feedLinks }: { feedLinks?: FeedLinks }) {
  if (!feedLinks) return null;
  const entries = DISTRIBUTION_PLATFORMS.filter((p) => feedLinks[p.key]);

  if (entries.length === 0) return null;

  return (
    <div className="flex items-center gap-3 mb-6">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Listen on
      </span>
      {entries.map((platform) => {
        const Icon = PLATFORM_ICONS[platform.key] ?? Headphones;
        return (
          <a
            key={platform.key}
            href={feedLinks[platform.key]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            title={platform.label}
          >
            <Icon size={20} />
            <span className="sr-only">{platform.label}</span>
          </a>
        );
      })}
    </div>
  );
}
