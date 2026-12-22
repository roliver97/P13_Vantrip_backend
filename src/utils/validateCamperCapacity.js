const validateCamperCapacity = (capacity) => {
  const parsed = Number(capacity)
  if (
    capacity === undefined ||
    capacity === '' ||
    !Number.isInteger(parsed) ||
    parsed < 1 ||
    parsed > 10
  ) {
    return null
  }
  return parsed
}

module.exports = { validateCamperCapacity }
