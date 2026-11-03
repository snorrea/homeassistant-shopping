/** True for Home Assistant to-do list entity ids (`todo.*`). */
export function isTodoEntityId(entityId: string): boolean {
  return entityId.startsWith('todo.');
}
