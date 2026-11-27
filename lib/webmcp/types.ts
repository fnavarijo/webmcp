/**
 * The part of the WebMCP API this app uses.
 * Spec: https://webmachinelearning.github.io/webmcp/
 */

declare global {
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

export {};
