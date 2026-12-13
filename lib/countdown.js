function countdownStartAt(data, now) {
  const durationMs = Math.max(1000, Math.min(7000, Number(data?.durationMs) || 3000));
  const startAt = data?.startAt;
  if (Number.isSafeInteger(startAt)) return Math.min(startAt, now + 7000);
  return now + durationMs;
}

module.exports = { countdownStartAt };
