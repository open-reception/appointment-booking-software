<script lang="ts">
  import { refreshSession } from "#lib/utils/session.ts";
  import { onMount } from "svelte";
  import type { LayoutProps } from "./$types";
  import { auth } from "#lib/stores/auth.ts";
  import { tenants } from "#lib/stores/tenants.ts";
  import { staffCrypto } from "#lib/stores/staff-crypto.ts";
  import { notifications } from "#lib/stores/notifications.ts";
  import { staff } from "#lib/stores/staff.ts";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
  import { browser } from "$app/env";
  import { page } from "$app/state";
  import MissingStaffCrypto from "./(components)/MissingStaffCrypto.svelte";
  import { openDialog } from "#lib/components/ui/responsive-dialog/index.ts";
  import { clock } from "#lib/stores/time.ts";
  import InactivityWarning from "./(components)/InactivityWarning.svelte";

  let { data, children }: LayoutProps = $props();

  let intervalSession: ReturnType<typeof setInterval> | null = null;
  let intervalData: ReturnType<typeof setInterval> | null = null;

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        enabled: browser,
      },
    },
  });

  onMount(() => {
    if (data?.user) {
      auth.setUser(data.user);
    }

    initTenants();
    initStaffCrypto();
    updateStores();

    if (!intervalData) {
      intervalData = setInterval(updateStores, 2 * 60 * 1000); // 2 minutes
    }
    if (!intervalSession) {
      intervalSession = setInterval(refreshSession, 10 * 60 * 1000); // 10 minutes
    }

    const unsubscribe = () => {
      if (intervalData) clearInterval(intervalData);
      if (intervalSession) clearInterval(intervalSession);
    };

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        updateStores();
        refreshSession();
      }
    };
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleFocus);
    };
  });

  $effect(() => {
    if (page.url.pathname) {
      auth.refreshLastActive();
    }
  });

  $effect(() => {
    if ($clock) {
      auth.checkLastActive();
    }
  });

  const updateStores = async () => {
    staff.load();
    notifications.load();
  };

  const initTenants = async () => {
    if (data?.tenants) {
      tenants.init(await data.tenants);
      if ($auth.user?.tenantId) {
        tenants.setCurrentTenant($auth.user.tenantId);
      }
    }
  };

  const initStaffCrypto = async () => {
    if (data?.user?.id && data?.user?.tenantId && data?.user.role !== "GLOBAL_ADMIN") {
      // Try to initialize from session storage (from login)
      const success = await staffCrypto.initFromSession(data.user.id, data.user.tenantId);
      if (success) {
        console.log("✅ Staff crypto initialized successfully");
      } else {
        openDialog("missing-staff-crypto");
        console.log("ℹ️ Staff crypto not initialized (no session data or error)");
      }
    }
  };
</script>

<QueryClientProvider client={queryClient}>
  {@render children()}
  <MissingStaffCrypto />
  <InactivityWarning />
</QueryClientProvider>
