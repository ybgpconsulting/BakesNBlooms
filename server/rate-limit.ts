/** In-memory stand-in for the Cloudflare rate-limit binding: `limit` calls per key in each window. */
export class RateLimiter {
  private readonly windows = new Map<string, { startedAt: number; count: number }>();

  constructor(private readonly max: number, private readonly periodMs: number) {}

  async limit({ key }: { key: string }): Promise<{ success: boolean }> {
    const now = Date.now();
    const current = this.windows.get(key);
    if (current && now - current.startedAt < this.periodMs) {
      current.count += 1;
      return { success: current.count <= this.max };
    }
    if (this.windows.size >= 5_000) {
      for (const [name, entry] of this.windows) if (now - entry.startedAt >= this.periodMs) this.windows.delete(name);
    }
    this.windows.set(key, { startedAt: now, count: 1 });
    return { success: true };
  }
}
