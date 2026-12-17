const getCsvCoordinates = (rawCamper) => {
  const lon = Number(rawCamper.lon)
  const lat = Number(rawCamper.lat)

  if (
    rawCamper?.lon !== undefined &&
    rawCamper?.lon !== '' &&
    rawCamper?.lat !== undefined &&
    rawCamper?.lat !== '' &&
    !Number.isNaN(lon) &&
    !Number.isNaN(lat)
  ) {
    return [lon, lat]
  }

  return undefined
}

module.exports = getCsvCoordinates
