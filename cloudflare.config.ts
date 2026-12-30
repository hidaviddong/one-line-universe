import { defineConfig, exports as lifecycle, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "one-line-universe",
    compatibilityDate: "2026-05-01",
    entrypoint: "src/index.mjs",
    workersDev: true,
    domains: ["universe.daviddong.me"],
    previewUrls: false,
    observability: { enabled: false },
    exports: { Universe: lifecycle.durableObject({ storage: "sqlite" }) },
    triggers: [triggers.scheduled({ schedule: "* * * * *" })]
  }
})
