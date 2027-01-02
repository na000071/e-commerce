import type { Instrumentation } from "next";

/** Next.js calls this for errors nothing else caught, and has already logged them. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, { routePath, routeType }) => {
  const { sendErrorReport } = await import("@/server/report-error");
  // The route is its pattern, such as /orders/[number], so nobody's own address is sent.
  await sendErrorReport(`Unexpected error (${routeType})`, error, routePath);
};
