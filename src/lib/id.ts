let counter = 0

/** A short id that is unique within the session. */
export function createId(): string {
  counter += 1
  return `t${Date.now().toString(36)}${counter.toString(36)}`
}
