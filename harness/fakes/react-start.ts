// Harness-only: server functions are replaced by synthetic adapters, so calling one is a plain function call.
export const useServerFn = <T,>(fn: T): T => fn;
