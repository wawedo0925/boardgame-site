type Seat = { attendance_status?: string | null; participation_role?: string; gm_pending?: boolean };

export function countsTowardsCapacity(kind: string | undefined, participant: Seat) {
  return participant.attendance_status !== "ABSENT" &&
    (kind !== "MURDER_MYSTERY" || (participant.participation_role === "PLAYER" && !participant.gm_pending));
}
