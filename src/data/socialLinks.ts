export type SocialPlatform = 'instagram' | 'facebook' | 'tiktok' | 'linkedin' | 'youtube';

export interface SocialLink {
  platform: SocialPlatform;
  url: string;
  /** Accessible name, e.g. "ROKZY EVENTS on Instagram". */
  label: string;
}

/**
 * Social media URLs are pending from the client. Empty list → no icons rendered.
 * Icons (white on transparent, rose on hover) are added together with the URLs.
 */
export const socialLinks: readonly SocialLink[] = [];
