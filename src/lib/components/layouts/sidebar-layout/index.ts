import type { Component } from "svelte";
import SidebarLayout from "./root.svelte";
import type { UserRole } from "#lib/server/auth/authorization-service.ts";

export { SidebarLayout };

export type NavItem = {
  title: string;
  routeId: string;
  url: string;
  isTenantOnly?: boolean;
  icon: Component;
  roles: UserRole[];
};
