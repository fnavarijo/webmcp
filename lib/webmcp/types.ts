/**
 * The part of the WebMCP API this app uses.
 * Spec: https://webmachinelearning.github.io/webmcp/
 */

export type ToolResult = {
  content: { type: "text"; text: string }[];
};

export type Tool = {
  name: string;
  description: string;
  /** JSON Schema for the arguments the agent passes to `execute`. */
  inputSchema?: object;
  annotations?: {
    readOnlyHint?: boolean;
    untrustedContentHint?: boolean;
    consequentialHint?: boolean;
  };
  // Arguments come from the agent, so each tool validates its own input.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  execute: (input: any) => Promise<ToolResult>;
};

type ModelContext = EventTarget & {
  /** Aborting `signal` unregisters the tool. */
  registerTool(tool: Tool, options?: { signal?: AbortSignal }): Promise<void>;
};

declare global {
  interface Document {
    /** Missing in browsers without WebMCP. */
    readonly modelContext?: ModelContext;
  }

  /** Declarative API: set when an agent submits a `toolname` form. */
  interface SubmitEvent {
    readonly agentInvoked?: boolean;
    /** Call after `preventDefault()`; the resolved value is the tool's output. */
    respondWith?(response: Promise<unknown>): void;
  }
}

// Declarative API attributes, so JSX accepts them.
// https://developer.chrome.com/docs/ai/webmcp/declarative-api
/* eslint-disable @typescript-eslint/no-unused-vars -- merging requires repeating React's type parameter */
declare module "react" {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
  }
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface TextareaHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface SelectHTMLAttributes<T> {
    toolparamdescription?: string;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */

export function textResult(text: string): ToolResult {
  return { content: [{ type: "text", text }] };
}
