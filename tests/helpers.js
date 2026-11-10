export function play(match, policy, max = 2000) {
  for (let i = 0; i < max && !match.over; i++) { const s = match.pendingShot(); if (!s) throw new Error('no pending shot'); match.resolvePlayer(policy(s)); }
  if (!match.over) throw new Error('match did not end');
}
