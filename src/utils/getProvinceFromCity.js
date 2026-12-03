const getProvinceFromCity = async (city) => {
  try {
    const url = `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(
      city.trim()
    )}&country=Spain&format=json&addressdetails=1&limit=1`

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'VantripApp/1.0'
      }
    })

    if (!response.ok) return ''

    const data = await response.json()
    const address = data[0]?.address

    return address?.province || address?.state || ''
  } catch (error) {
    console.error('Error fetching province:', error)
    return ''
  }
}

module.exports = { getProvinceFromCity }
