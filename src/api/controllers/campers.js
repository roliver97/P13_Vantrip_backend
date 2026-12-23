const Camper = require('../models/Camper')
const User = require('../models/User')
const setError = require('../../utils/setError')
const Booking = require('../models/Booking')
const { deleteFile } = require('../../utils/deleteFile')
const { resolveLocationFields } = require('../../utils/resolveLocationFields')
const { validateCamperCapacity } = require('../../utils/validateCamperCapacity')

const OWNER_ALLOWED_STATUSES = ['pending', 'workshop', 'discontinued']
const ADMIN_ALLOWED_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'workshop',
  'discontinued'
]

const createCamper = async (req, res, next) => {
  try {
    const userId = req.user._id
    const {
      title,
      brand,
      modelName,
      defaultPricePerDay,
      capacity,
      location,
      province,
      coordinates,
      description,
      seasonalPricing
    } = req.body

    if (
      !title?.trim() ||
      !brand?.trim() ||
      !modelName?.trim() ||
      !location?.trim() ||
      !description?.trim() ||
      !defaultPricePerDay
    ) {
      return next(
        setError(
          400,
          'Title, brand, model, location, price, capacity and description are required fields.'
        )
      )
    }

    let parsedSeasonalPricing = []
    if (seasonalPricing) {
      try {
        parsedSeasonalPricing =
          typeof seasonalPricing === 'string'
            ? JSON.parse(seasonalPricing)
            : seasonalPricing
      } catch (error) {
        return next(setError(400, 'Invalid format for seasonalPricing ⚠️'))
      }
    }

    const parsedPrice = Number(defaultPricePerDay)
    if (
      defaultPricePerDay === undefined ||
      defaultPricePerDay === '' ||
      Number.isNaN(parsedPrice) ||
      parsedPrice <= 0
    ) {
      return next(
        setError(
          400,
          'defaultPricePerDay must be a valid number greater than 0.'
        )
      )
    }

    const parsedCapacity = validateCamperCapacity(capacity)
    if (parsedCapacity === null) {
      return next(
        setError(400, 'capacity must be an integer between 1 and 10.')
      )
    }

    const wordCount = description.trim().split(/\s+/).length
    if (wordCount < 10) {
      return next(setError(400, 'Description must have at least 10 words.'))
    }

    const existingCamper = await Camper.findOne({
      owner: userId,
      title: title?.trim()
    })
    if (existingCamper) {
      return next(
        setError(409, 'You already have a camper posted with this title.')
      )
    }

    let resolvedLocation
    try {
      resolvedLocation = await resolveLocationFields({
        location,
        province,
        coordinates
      })
    } catch (error) {
      return next(setError(400, error.message))
    }

    const newCamper = new Camper({
      title: title.trim(),
      brand: brand.trim(),
      modelName: modelName.trim(),
      owner: userId,
      defaultPricePerDay: parsedPrice,
      cleaningFee:
        req.body.cleaningFee !== undefined ? Number(req.body.cleaningFee) : 30,
      weeklyDiscount:
        req.body.weeklyDiscount !== undefined
          ? Number(req.body.weeklyDiscount)
          : 10,
      capacity: parsedCapacity,
      description: description.trim(),
      location: resolvedLocation.location,
      province: resolvedLocation.province,
      coordinates: resolvedLocation.coordinates,
      seasonalPricing: parsedSeasonalPricing,
      status: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      rejectionReason: ''
    })

    if (req.files?.length > 0) {
      if (req.files?.length > 8)
        return next(
          setError(
            400,
            'A camper cannot have more than 8 images in total 🖼️... Try removing images to meet the limit.'
          )
        )

      newCamper.images = req.files.map((file) => file.path)
    }

    const savedCamper = await newCamper.save()
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $push: {
          postedCampers: savedCamper._id
        }
      },
      { new: true, runValidators: true }
    ).select('-password')

    const postedCampersCount = updatedUser.postedCampers.length

    return res.status(201).json({
      message: `New camper created and added to your profile. Now you have ${postedCampersCount} posted campers! 🎉`,
      camper: savedCamper
    })
  } catch (error) {
    return next(error)
  }
}

const getCampers = async (req, res, next) => {
  try {
    // We extract both the search query and the filters that the frontend will add to `req.query` via the URL.
    const { query, location, capacity, startDate, endDate } = req.query
    const isAdmin = req.user?.role === 'admin'
    const andConditions = isAdmin ? [] : [{ status: 'approved' }]

    if (query) {
      const queryWords = query.trim().split(/\s+/)
      const wordRegexes = queryWords.map((word) => new RegExp(word, 'i')) // 'i' de insensitive === case insensitive
      const users = await User.find({
        $or: [
          { firstName: { $in: wordRegexes } }, // not { firstName: { $regex: queryWords, $options: 'i' } }, cause regex doesn't accept an array, only string. For MongoDB to read an array, we need $in, but previosuly we need to regex every single word before we put it inside $in
          { lastName: { $in: wordRegexes } },
          { username: { $in: wordRegexes } }
        ]
      }).select('_id')
      const userIds = users.map((user) => user._id)

      const searchConditions = wordRegexes.map((regexWord) => {
        //returns an object that meets ANY of these conditions ⬇️
        return {
          $or: [
            { title: regexWord },
            { brand: regexWord },
            { modelName: regexWord },
            { location: regexWord },
            { province: regexWord },
            { description: regexWord },
            { owner: { $in: userIds } }
          ]
        }
      })

      andConditions.push({ $and: searchConditions })
      //? We create an object with a key named "$and" and, as its value, the array we just created, "searchConditions".
      // Subsequently, when we use the MongoDB method (`Camper.find(queryConditions)`), MongoDB will interpret the `$and` key as a condition: ALL conditions (`searchConditions`) must be met.
    }

    if (location) {
      const locationRegex = new RegExp(location, 'i')
      andConditions.push({
        $or: [{ location: locationRegex }, { province: locationRegex }]
      })
    }

    if (capacity) {
      andConditions.push({ capacity: { $gte: Number(capacity) } })
    }

    if (startDate && endDate) {
      const conflictingBookings = await Booking.find({
        status: { $nin: ['cancelled', 'rejected'] },
        startDate: { $lte: new Date(endDate) },
        endDate: { $gte: new Date(startDate) }
      }).select('camper')

      const busyCamperIds = conflictingBookings.map((booking) => booking.camper)
      andConditions.push({ _id: { $nin: busyCamperIds } })
    }

    const queryConditions =
      andConditions.length > 0 ? { $and: andConditions } : {} // $nin === "not in"
    // Since the booking schema defines `camper` with the type `mongoose.Schema.Types.ObjectId`, `booking.camper` will return the ID directly, not the entire camper object. It would be different if we used `.populate` within the schema, but that is not the case here.

    const campers = await Camper.find(queryConditions)
      .populate('owner', 'firstName lastName username avatar')
      .sort({ createdAt: -1 }) // if queryConditions is {}, it will return all of them
    return res.status(200).json({
      message: '✅ The search for campers was successful',
      searchItems: campers.length,
      campers
    })
  } catch (error) {
    return next(error)
  }
}

const getCamper = async (req, res, next) => {
  const { id } = req.params

  try {
    const camper = await Camper.findById(id).populate(
      'owner',
      'firstName lastName avatar'
    )

    if (!camper) return next(setError(404, 'Camper not found 🔍'))

    const isAdmin = req.user?.role === 'admin'
    const isOwner =
      req.user?._id && camper.owner?._id?.toString() === req.user._id.toString()

    if (camper.status !== 'approved' && !isAdmin && !isOwner) {
      return next(setError(404, 'Camper not found 🔍'))
    }

    return res.status(200).json(camper)
  } catch (error) {
    return next(error)
  }
}

const deleteCamper = async (req, res, next) => {
  try {
    const deletedCamper = req.camper
    if (!deletedCamper) return next(setError(404, 'Camper not found 🔍'))
    await deletedCamper.deleteOne()

    const imagesToDelete = deletedCamper.images

    if (imagesToDelete && deletedCamper.images.length > 0) {
      for (const image of imagesToDelete) {
        if (image.includes('cloudinary')) {
          await deleteFile(image)
        }
      }
    }

    await User.findByIdAndUpdate(deletedCamper.owner, {
      $pull: { postedCampers: deletedCamper._id }
    })

    return res.status(200).json({
      message: `${deletedCamper.title} was successfully deleted from Database! 🗑️`
    })
  } catch (error) {
    return next(error)
  }
}

const updateCamper = async (req, res, next) => {
  try {
    const camperToUpdate = req.camper
    if (!camperToUpdate) {
      return next(setError(404, 'Camper not found 🔍'))
    }

    const {
      title,
      brand,
      modelName,
      defaultPricePerDay,
      cleaningFee,
      weeklyDiscount,
      seasonalPricing,
      capacity,
      description,
      location,
      province,
      coordinates,
      status,
      rejectionReason
    } = req.body

    if (title) camperToUpdate.title = title.trim()
    if (brand) camperToUpdate.brand = brand.trim()
    if (modelName) camperToUpdate.modelName = modelName.trim()
    if (description !== undefined)
      camperToUpdate.description = description.trim()
    if (defaultPricePerDay !== undefined)
      camperToUpdate.defaultPricePerDay = Number(defaultPricePerDay)
    if (cleaningFee !== undefined)
      camperToUpdate.cleaningFee = Number(cleaningFee)
    if (weeklyDiscount !== undefined)
      camperToUpdate.weeklyDiscount = Number(weeklyDiscount)
    if (capacity !== undefined) {
      const parsedCapacity = validateCamperCapacity(capacity)
      if (parsedCapacity === null) {
        return next(
          setError(400, 'capacity must be an integer between 1 and 10.')
        )
      }
      camperToUpdate.capacity = parsedCapacity
    }
    if (location) {
      let resolvedLocation
      try {
        resolvedLocation = await resolveLocationFields({
          location,
          province,
          coordinates
        })

        camperToUpdate.location = resolvedLocation.location
        camperToUpdate.province = resolvedLocation.province
        camperToUpdate.coordinates = resolvedLocation.coordinates
      } catch (error) {
        return next(setError(400, error.message))
      }
    }

    if (seasonalPricing) {
      // In the frontend, the native browser FormData API only accepts binary files or plain text (strings), forcing us to send arrays/objects serialized with JSON.stringify(). Multer parses these fields on the backend as raw strings rather than JavaScript objects. That would break the fields of the model that are arrays or objects, like seasonalPricing.
      try {
        camperToUpdate.seasonalPricing =
          typeof seasonalPricing === 'string'
            ? JSON.parse(seasonalPricing)
            : seasonalPricing
      } catch (error) {
        return next(setError(400, 'Invalid format for seasonalPricing ⚠️'))
      }
    }

    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file) => file.path)

      if (camperToUpdate.images.length + newImages.length > 8)
        return next(
          setError(
            400,
            'A camper cannot have more than 8 images in total 🖼️... Try removing images to meet the limit.'
          )
        )

      camperToUpdate.images = [...camperToUpdate.images, ...newImages]
    }

    const normalizedStatus = typeof status === 'string' ? status.trim() : status
    if (normalizedStatus !== undefined && normalizedStatus !== '') {
      if (req.user?.role !== 'admin') {
        return next(
          setError(
            403,
            'Only admins can change camper status using this form. Use PATCH /:id/status for owner transitions.'
          )
        )
      }

      if (!ADMIN_ALLOWED_STATUSES.includes(normalizedStatus)) {
        return next(setError(400, 'Invalid camper status.'))
      }

      camperToUpdate.status = normalizedStatus
      camperToUpdate.reviewedBy = req.user._id
      camperToUpdate.reviewedAt = new Date()
      camperToUpdate.rejectionReason =
        normalizedStatus === 'rejected' ? (rejectionReason || '').trim() : ''
    }

    const updatedCamper = await camperToUpdate.save()

    return res.status(200).json({
      message: 'Camper updated succesfully! ✨',
      camper: updatedCamper
    })
  } catch (error) {
    return next(error)
  }
}

const deleteCamperImage = async (req, res, next) => {
  try {
    const camper = req.camper
    const { imageUrl } = req.body
    if (!imageUrl) {
      return next(setError(400, 'Image URL is required 🖼️'))
    }

    if (camper.images.length <= 1) {
      return next(
        setError(400, 'A camper must have at least one image remaining ⚠️')
      )
    }

    if (!camper.images.includes(imageUrl))
      return next(setError(400, 'Image not found in this camper 🔍'))

    if (imageUrl.includes('cloudinary')) await deleteFile(imageUrl)

    camper.images = camper.images.filter((img) => img !== imageUrl)
    await camper.save()

    return res.status(200).json({
      message: 'Image removed succesfully! 🗑️',
      images: camper.images
    })
  } catch (error) {
    return next(error)
  }
}

const moderateCamper = async (req, res, next) => {
  try {
    const camper = req.camper || (await Camper.findById(req.params.id))
    if (!camper) return next(setError(404, 'Camper not found 🔍'))

    const { status, rejectionReason = '' } = req.body
    const isAdmin = req.user?.role === 'admin'

    if (isAdmin) {
      if (!ADMIN_ALLOWED_STATUSES.includes(status)) {
        return next(setError(400, 'Invalid camper status.'))
      }

      camper.status = status
      camper.reviewedBy = req.user._id
      camper.reviewedAt = new Date()
      camper.rejectionReason =
        status === 'rejected' ? rejectionReason.trim() : ''
    } else {
      if (camper.status === 'rejected') {
        return next(
          setError(403, 'Cannot change status while camper is rejected.')
        )
      }

      if (!OWNER_ALLOWED_STATUSES.includes(status)) {
        return next(
          setError(
            403,
            'Owners can only set pending, workshop, or discontinued.'
          )
        )
      }

      if (camper.status === status) {
        return res.status(200).json({
          message: `Camper status is already ${status}.`,
          camper
        })
      }

      camper.status = status
      if (status === 'pending') {
        camper.reviewedBy = null
        camper.reviewedAt = null
        camper.rejectionReason = ''
      }
    }

    await camper.save()

    return res.status(200).json({
      message: `Camper status updated to ${status}.`,
      camper
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  createCamper,
  getCampers,
  getCamper,
  deleteCamper,
  updateCamper,
  deleteCamperImage,
  moderateCamper
}
