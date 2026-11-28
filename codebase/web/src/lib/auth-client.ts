// Better Auth browser client. Only signs in / out; it never decides permissions.
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
