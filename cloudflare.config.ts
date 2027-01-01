import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "moneyfind",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-31",
    // 本番。wwwはwwwなしへ転送する(next.config.ts)
    workersDev: false,
    domains: ["moneyfind.online", "www.moneyfind.online", "test.moneyfind.online"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // 値はCloudflareに登録する。ここには書かない
      CLERK_SECRET_KEY: bindings.secret(),
      SUPABASE_SERVICE_ROLE_KEY: bindings.secret(),
      STRIPE_SECRET_KEY: bindings.secret(),
      STRIPE_WEBHOOK_SECRET: bindings.secret(),
      STRIPE_SUBSCRIPTION_WEBHOOK_SECRET: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      STRIPE_PRICE_ID: bindings.secret(),
      ADMIN_EMAIL: bindings.secret(),
    },
  }),
});
