import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,
  debug: false,

  beforeSend(event, hint) {
    // Sanitize PII
    if (event.user) {
      delete event.user.ip_address;
      delete event.user.email;
    }
    // Sanitize any payload resembling a contract
    if (event.request?.data) {
      const dataStr = JSON.stringify(event.request.data);
      if (dataStr.includes("pragma solidity") || dataStr.includes("contract ")) {
        event.request.data = "[REDACTED_CONTRACT_CODE]";
      }
    }
    return event;
  },
});
