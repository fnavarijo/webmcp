"use client";

import { useEffect } from "react";
import { tools } from "@/lib/webmcp/tools";

/** Registers the app's WebMCP tools while mounted. Renders nothing. */
export function WebMCP() {
  useEffect(() => {
    const modelContext = document.modelContext;
    if (!modelContext) return; // Browser without WebMCP.

    const controller = new AbortController();
    for (const tool of tools) {
      modelContext.registerTool(tool, { signal: controller.signal }).catch((error) => {
        // Unmounting mid-registration rejects the promise; that is the cleanup working.
        if (controller.signal.aborted) return;
        console.error(`WebMCP: could not register "${tool.name}"`, error);
      });
    }
    return () => controller.abort();
  }, []);

  return null;
}
