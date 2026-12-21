const path = require('path')
const parseCSV = require('../../utils/parseCSV')
const Camper = require('../../api/models/Camper')
const getCsvCoordinates = require('../../utils/getCsvCoordinates')
const { resolveLocationFields } = require('../../utils/resolveLocationFields')

const seedCampers = async (usersMap) => {
  try {
    console.log('🚐 Seeding campers...')
    const campersPath = path.join(__dirname, '../../../data/campers.csv')
    const rawCampers = parseCSV(campersPath)
    console.log(`📄 Found ${rawCampers.length} campers in CSV files`)

    const savedCampersMap = new Map()
    for (const rawCamper of rawCampers) {
      // Using 'for...of' instead of 'forEach' to properly handle sequential asynchronous operations with 'await'
      const ownerUser = usersMap.get(rawCamper.ownerEmail.toLowerCase().trim())
      if (!ownerUser) {
        throw new Error(
          `Owner with email ${rawCamper.ownerEmail} not found for camper ${rawCamper.camperCode}`
        )
      }

      const imagesArray = rawCamper.images
        ? rawCamper.images
            .split(';')
            .map((img) => img.trim())
            .filter(Boolean) // Only keep actual images, filtering out empty fields (falsy values)
        : []

      const csvCoordinates = getCsvCoordinates(rawCamper)

      let resolvedLocation = {}

      try {
        const geocoded = await resolveLocationFields({
          location: rawCamper.location,
          province: rawCamper.province,
          coordinates: csvCoordinates
        })

        if (
          !Array.isArray(geocoded.coordinates) ||
          geocoded.coordinates.length !== 2
        ) {
          throw new Error(
            'Geocoding did not return valid [lon, lat] coordinates'
          )
        }

        resolvedLocation = {
          location: geocoded.location || rawCamper.location?.trim(),
          province: geocoded.province || rawCamper.province?.trim(),
          coordinates: geocoded.coordinates
        }
      } catch (error) {
        console.warn(
          `⚠️ Geocoding fallback used for ${rawCamper.camperCode} (${rawCamper.location}): ${error.message}`
        )

        resolvedLocation = {
          location: rawCamper.location?.trim(),
          province: rawCamper.province?.trim(),
          coordinates: csvCoordinates
        }
      }

      const ALLOWED_STATUSES = [
        'pending',
        'approved',
        'rejected',
        'workshop',
        'discontinued'
      ]

      const csvStatus = rawCamper.status?.trim().toLowerCase()
      const resolvedStatus = ALLOWED_STATUSES.includes(csvStatus)
        ? csvStatus
        : 'pending'

      const newCamper = new Camper({
        title: rawCamper.title,
        brand: rawCamper.brand,
        modelName: rawCamper.modelName,
        owner: ownerUser._id,
        defaultPricePerDay: Number(rawCamper.defaultPricePerDay),
        cleaningFee: Number(rawCamper.cleaningFee) || 30,
        weeklyDiscount: Number(rawCamper.weeklyDiscount) || 10,
        capacity: Number(rawCamper.capacity),
        description: rawCamper.description || '',
        images: imagesArray,
        location: resolvedLocation.location,
        province: resolvedLocation.province,
        coordinates: resolvedLocation.coordinates,
        status: resolvedStatus
      })

      const savedCamper = await newCamper.save()
      savedCampersMap.set(rawCamper.camperCode, savedCamper)

      ownerUser.postedCampers.push(savedCamper._id) // 'ownerUser' retrieved from Map() is an object reference, not a copy. So modifying it directly updates the original Mongoose document before saving
      await ownerUser.save()
    }
    console.log(`✅ ${savedCampersMap.size} Campers successfully inserted`)
    return savedCampersMap
  } catch (error) {
    console.error('❌ Error executing campers seed:', error)
    throw error
  }
}

module.exports = seedCampers
