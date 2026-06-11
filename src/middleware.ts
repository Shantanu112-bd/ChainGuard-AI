import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Initialize Upstash Redis & Ratelimit
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
let ratelimit: Ratelimit | null = null;

if (redisUrl && redisToken) {
  const redis = new Redis({
    url: redisUrl,
    token: redisToken,
  });
  
  // 500 audits/day per user/IP
  ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(500, "1 d"),
  });
}

export async function middleware(request: NextRequest) {
  // Better Auth handles its own session logic, but we can do a quick check here if needed.
  // For rate limiting specifically:
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  
  if (request.nextUrl.pathname.startsWith("/api/audit/trigger")) {
    if (ratelimit) {
      const { success, limit, remaining, reset } = await ratelimit.limit(ip);

      if (!success) {
        return NextResponse.json(
          { error: "rate_limit_exceeded", message: "500/500 audits used today. Resets in 24h", limit, remaining, retryAfter: reset },
          { status: 429, headers: { "Retry-After": Math.ceil((reset - Date.now()) / 1000).toString() } }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/audit/:path*"],
};
