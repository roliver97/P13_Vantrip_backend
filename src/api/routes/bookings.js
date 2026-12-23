const {
  isAuth,
  isBookingOwnerOrAdmin,
  isAdmin
} = require('../../middlewares/auth')
const {
  createBooking,
  getBooking,
  getBookings,
  cancelBooking,
  getCamperUnavailableDates,
  getMyBookings,
  moderateBooking
} = require('../controllers/bookings')

const bookingsRouter = require('express').Router()
require('../models/Booking')

//STATIC ROUTES
bookingsRouter.post('/', [isAuth], createBooking)
bookingsRouter.get('/', [isAuth, isAdmin], getBookings)
bookingsRouter.get('/me', [isAuth], getMyBookings)

//PREFIXED ROUTES
bookingsRouter.get('/camper/:camperId/availability', getCamperUnavailableDates)

//DYNAMIC ROUTES
bookingsRouter.get('/:id', [isAuth, isBookingOwnerOrAdmin], getBooking)
bookingsRouter.patch('/:id', [isAuth, isBookingOwnerOrAdmin], cancelBooking)
bookingsRouter.patch('/:id/status', [isAuth, isAdmin], moderateBooking)

module.exports = bookingsRouter
