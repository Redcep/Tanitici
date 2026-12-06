const MB = 1024 * 1024;

export const LIMITS = {
  maxImages: 6,      // Discord mesaj başına en fazla 10 ek; logo, ses, video ve data.json için yer bırakılır
  maxAttachments: 10,
  maxTextLength: 4000,
};

export function getConfig() {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const channelId = process.env.DISCORD_CHANNEL_ID;
  if (!botToken || !channelId) {
    throw new Error("DISCORD_BOT_TOKEN ve DISCORD_CHANNEL_ID .env.local içinde tanımlı olmalı");
  }
  return {
    botToken,
    channelId,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    maxUploadMb: Number(process.env.DISCORD_MAX_UPLOAD_MB ?? 10),
    maxUploadBytes: Number(process.env.DISCORD_MAX_UPLOAD_MB ?? 10) * MB,
  };
}
