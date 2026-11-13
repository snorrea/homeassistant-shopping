/** True for Home Assistant to-do list entity ids (`todo.*`). */
export function isTodoEntityId(entityId: string): boolean {
  return /^todo\.[a-z0-9_]+$/.test(entityId);
}
