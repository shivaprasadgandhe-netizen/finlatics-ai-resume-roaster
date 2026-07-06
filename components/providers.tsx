"use client";

import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";

/**
 * SessionProvider (and the React Context it relies on) can only run on the
 * client. app/layout.tsx is a Server Component, so it cannot render
 * SessionProvider directly — it must be crossed into a client boundary via
 * a wrapper component like this one, which is imported into the server
 * layout and receives the server-fetched `session` as a plain prop.
 *
 * See: https://next-auth.js.org/getting-started/example#in-app-directory
 */
export default function Providers({
  children,
  session,
}: {
  children: React.ReactNode;
  session: Session | null;
}) {
  return <SessionProvider session={session}>{children}</SessionProvider>;
}
