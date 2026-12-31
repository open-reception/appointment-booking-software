import type { SelectUser } from "#lib/server/db/central-schema.ts";

export type TStaff = Pick<SelectUser, "id" | "name" | "role" | "email">;

export type TStaffKeyShare = {
  tunnelId: string;
  encryptedTunnelKey: string;
  passkeyId: string;
};
