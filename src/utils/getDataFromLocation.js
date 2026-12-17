const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const getDataFromLocation = async (city) => {
  const trimmedCity = city?.trim() || ''
  if (!trimmedCity) {
    throw new Error('Location is required')
  }

  await wait(1100) // Avoid Nominatim service errors (min 1 second between requests)

  const url = `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(
    city.trim()
  )}&country=Spain&format=json&addressdetails=1&limit=1`

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'VantripApp/1.0'
    }
  })

  if (!response.ok) {
    throw new Error(`Geocoding service error (${response.status})`)
  }

  const data = await response.json()
  const result = data[0]

  if (!result) {
    throw new Error(`Location "${trimmedCity}" not found in Spain`)
  }

  const address = result?.address
  const province = address?.province || address?.state || ''
  const lat = Number(result?.lat)
  const lon = Number(result?.lon)

  const coordinates =
    Number.isFinite(lon) && Number.isFinite(lat) ? [lon, lat] : undefined

  return { province, coordinates }
}

module.exports = { getDataFromLocation }
