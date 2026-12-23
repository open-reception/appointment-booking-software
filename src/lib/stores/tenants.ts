import logger from "#lib/logger/index.ts";
import type { TTenant } from "#lib/types/tenant.ts";
import { changeTenantUsingApi } from "#lib/utils/tenants.ts";
import { toast } from "svelte-sonner";
import { get, writable } from "svelte/store";
import { auth } from "./auth";
import { m } from "#i18n/messages.js";
import { goto } from "$app/navigation";
import { ROUTES } from "#lib/const/routes.ts";
import { agents } from "./agents";
import { channels } from "./channels";
import { resolve } from "$app/paths";

const log = logger.setContext("TenantsStore");

interface TenantState {
  tenants: TTenant[];
  isLoading: boolean;
  currentTenant: TTenant | null;
}

const createTenantsStore = () => {
  const store = writable<TenantState>({
    tenants: [],
    isLoading: true,
    currentTenant: null,
  });

  return {
    ...store,
    init: (tenants: TTenant[]) => {
      store.set({ tenants, isLoading: false, currentTenant: null });
    },
    setCurrentTenant: (tenantId: string | null) => {
      const curTenant = auth.getTenant();

      // Switch tenant on api level
      if (tenantId !== curTenant) {
        const success = changeTenantUsingApi(tenantId);
        if (!success) {
          log.error("Failed to change tenant via API", { tenantId });
          toast.error(m["tenants.failedToSwitch"]());
          return;
        }
      }

      // Update store
      store.update((state) => {
        const currentTenant = state.tenants.find((t) => t.id === tenantId) || null;
        auth.setTenantId(tenantId);
        return { ...state, currentTenant };
      });
      agents.load();
      channels.load();

      // Redirect to dashboard main if tenant changed to avaoid showing data from previous tenant
      if (tenantId !== curTenant) {
        goto(resolve(ROUTES.DASHBOARD.MAIN));
      }
    },
    reload: async () => {
      store.update((state) => {
        return { ...state, isLoading: true };
      });
      try {
        const res = await fetch(`/api/tenants`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
        });

        const body = await res.json();
        const tenants = body.tenants ?? ([] as TTenant[]);
        const newCurrentTenantId = auth.getTenant();
        const newCurrentTenant = tenants.find((t: TTenant) => t.id === newCurrentTenantId) || null;

        triggerOnboardingNotifications(newCurrentTenant, get(store));

        store.update((state) => {
          return {
            ...state,
            tenants,
            isLoading: false,
            currentTenant: newCurrentTenant,
          };
        });
      } catch (error) {
        store.update((state) => {
          return { ...state, isLoading: false };
        });
        console.error("Failed to parse tenants response", { error });
      }
    },
  };
};

export const tenants = createTenantsStore();

const triggerOnboardingNotifications = (
  newCurrentTenant: TTenant | null,
  curState: TenantState,
) => {
  if (newCurrentTenant && newCurrentTenant?.setupState !== "READY") {
    // In the progress on configuring settings?
    if (
      newCurrentTenant?.setupState === "SETTINGS" &&
      curState.currentTenant?.setupState === "SETTINGS"
    ) {
      return;
    }

    // In the progress on configuring the first channel?
    if (newCurrentTenant?.setupState === "CHANNELS") {
      const hasCompleteChannel = get(channels).channels.some(
        (c) => c.agentIds?.length > 0 && c.slotTemplates?.length > 0 && c.pause === false,
      );
      if (!hasCompleteChannel && curState.currentTenant?.setupState === "CHANNELS") {
        return;
      }
    }

    toast.info(m["dashboard.onboarding.notification.ongoing.title"](), {
      duration: 4000,
      description: m["dashboard.onboarding.notification.ongoing.description"](),
      action: {
        label: m["dashboard.onboarding.notification.ongoing.action"](),
        onClick: () => goto(resolve(ROUTES.DASHBOARD.MAIN)),
      },
    });
  } else {
    if (curState && curState.currentTenant && curState.currentTenant?.setupState !== "READY") {
      toast.info(m["dashboard.onboarding.notification.done.title"](), {
        duration: 4000,
        description: m["dashboard.onboarding.notification.done.description"](),
        action: {
          label: m["dashboard.onboarding.notification.done.action"](),
          onClick: () => goto(resolve(ROUTES.MAIN)),
        },
      });
    }
  }
};
