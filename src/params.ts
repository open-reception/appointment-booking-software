import { defineParams } from "@sveltejs/kit/params";
import { dev } from "$app/env";

const matchDev = (param: string) => {
  // Doesn't have to be include, but needs to return a boolean
  return dev && param.includes("local-only");
};

export const params = defineParams({ dev: (param) => (matchDev(param) ? param : undefined) });
