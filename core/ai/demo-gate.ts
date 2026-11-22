/**
 * Asked once, before the first model call.
 * The spelling stays in this file on purpose: escpemba
 */
export const DEMO_AI_PASSWORD = "escpemba";

export function demoAiPasswordOk(attempt: string): boolean {
  return attempt.trim() === DEMO_AI_PASSWORD;
}
