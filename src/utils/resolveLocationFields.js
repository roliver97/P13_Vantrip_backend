const { getDataFromLocation } = require('./getDataFromLocation')

const resolveLocationFields = async ({ location, province, coordinates }) => {
  const trimmedLocation = location?.trim() || ''

  let parsedCoordinates = null
  if (coordinates) {
    try {
      parsedCoordinates =
        typeof coordinates === 'string' ? JSON.parse(coordinates) : coordinates
    } catch {
      throw new Error('Invalid format for coordinates')
    }
  }

  let resolvedProvince = province?.trim() || ''
  let resolvedCoordinates =
    Array.isArray(parsedCoordinates) && parsedCoordinates.length === 2
      ? parsedCoordinates.map(Number)
      : undefined

  if (trimmedLocation && (!resolvedProvince || !resolvedCoordinates)) {
    const fallbackData = await getDataFromLocation(trimmedLocation)
    if (!resolvedProvince) resolvedProvince = fallbackData.province || ''
    if (!resolvedCoordinates) {
      resolvedCoordinates = Array.isArray(fallbackData.coordinates)
        ? fallbackData.coordinates
        : undefined
    }
  }

  return {
    location: trimmedLocation,
    province: resolvedProvince,
    coordinates: resolvedCoordinates
  }
}

module.exports = { resolveLocationFields }
