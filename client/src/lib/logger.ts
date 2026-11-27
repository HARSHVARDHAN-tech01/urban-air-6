/** Structured client error reporter routed to `console.error` outside UI components. */
export function reportClientError(scope: string, error: Error, extra?: string): void {
  console.error(`[AirWise ${scope}]`, error, extra);
}
