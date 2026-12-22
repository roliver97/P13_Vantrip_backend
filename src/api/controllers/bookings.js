const setError = require('../../utils/setError')
const Booking = require('../models/Booking')
const Camper = require('../models/Camper')

const createBooking = async (req, res, next) => {
  try {
    const { camperId, name, email, phone, startDate, endDate } = req.body
    const userId = req.user?._id

    if (!userId) {
      return next(setError(401, 'Authentication required'))
    }

    const camper = await Camper.findById(camperId)
    if (!camper) {
      return next(setError(404, 'Camper not found 🔍'))
    }
    const currentDate = new Date()
    currentDate.setHours(0, 0, 0, 0)
    const start = new Date(startDate)
    start.setHours(0, 0, 0, 0)
    const end = new Date(endDate)
    end.setHours(0, 0, 0, 0)

    if (start < currentDate)
      return next(setError(400, 'You cannot book on the past! ⏳'))
    if (end <= start)
      return next(setError(400, 'End date must be after start date! 📅'))

    // Checking existing reservations
    const conflictingBooking = await Booking.findOne({
      camper: camperId,
      status: { $ne: 'cancelled' },
      startDate: { $lte: end }, // $lt === less or equal than
      endDate: { $gte: start } // $gt === greater or equal than
    })

    if (conflictingBooking) {
      return next(
        setError(400, 'This camper is already booked for these dates! 🚫🏕️')
      )
    }

    // Price calculation
    const bookingTime = Math.abs(end - start)
    const bookingCompleteDays = Math.ceil(bookingTime / (1000 * 60 * 60 * 24))

    const matchedSeason = Array.isArray(camper.seasonalPricing)
      ? camper.seasonalPricing.find(
          (season) =>
            start >= new Date(season.startDate) &&
            end <= new Date(season.endDate)
        )
      : null

    const basePrice =
      matchedSeason?.seasonalPricePerDay ?? camper.defaultPricePerDay
    const baseStayPrice = bookingCompleteDays * basePrice

    const entitlementToWeeklyDiscount =
      bookingCompleteDays >= 7 && (camper.weeklyDiscount ?? 0) > 0

    const discountAmount = entitlementToWeeklyDiscount
      ? (baseStayPrice * camper.weeklyDiscount) / 100
      : 0
    const totalPrice =
      baseStayPrice - discountAmount + (camper.cleaningFee ?? 0)

    const newBooking = new Booking({
      user: req.user._id,
      camper: camperId,
      name,
      email,
      phone,
      startDate,
      endDate,
      totalPrice,
      status: 'pending'
    })

    await newBooking.save()

    return res
      .status(201)
      .json({ message: 'Booking created successfully! ✅', newBooking })
  } catch (error) {
    return next(error)
  }
}

const getBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find()
    return res.status(200).json({
      message: '✅ The search for bookings was successful',
      bookings
    })
  } catch (error) {
    return next(error)
  }
}

const getBooking = async (req, res, next) => {
  try {
    const { id } = req.params
    const booking = await Booking.findById(id).populate('camper')

    if (!booking) return next(setError(404, 'Booking not found 🔍'))

    return res.status(200).json(booking)
  } catch (error) {
    return next(error)
  }
}

const getMyBookings = async (req, res, next) => {
  try {
    const userId = req.user._id
    const bookings = await Booking.find({ user: userId })
      .populate('camper')
      .sort({ createdAt: -1 })

    return res.status(200).json({
      message: '✅ The search for your bookings was successful',
      bookings
    })
  } catch (error) {
    return next(error)
  }
}

const cancelBooking = async (req, res, next) => {
  const { id } = req.params
  try {
    const booking = await Booking.findById(id)
    if (!booking) {
      return next(setError(404, 'Booking not found 🔍'))
    }

    const isOwner = booking.user?.toString() === req.user._id.toString()
    const isAdmin = req.user.role === 'admin'

    if (!isOwner && !isAdmin) {
      return next(setError(403, 'You cannot cancel this booking🙅🏼‍♂️'))
    }

    booking.status = 'cancelled'
    await booking.save()

    return res.status(200).json({
      message: 'Booking cancelled successfully! 🚫',
      booking
    })
  } catch (error) {
    return next(error)
  }
}

const getCamperUnavailableDates = async (req, res, next) => {
  try {
    const { camperId } = req.params

    const camper = await Camper.findById(camperId)
    if (!camper) {
      return next(setError(404, 'Camper not found 🔍'))
    }

    const bookings = await Booking.find({
      camper: camperId,
      status: { $ne: 'cancelled' }
    }).select('startDate endDate -_id')

    return res.status(200).json({
      message: '✅ Unavailable dates retrieved successfully',
      unavailableDates: bookings
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  createBooking,
  getBooking,
  getBookings,
  getMyBookings,
  cancelBooking,
  getCamperUnavailableDates
}
