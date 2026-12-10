export function shouldApproveOrganizerReport(canManage: boolean, actorId: number, playerIds: Array<number | null>): boolean {
  return canManage && playerIds.length === 2 && playerIds.every((id) => id !== actorId);
}
