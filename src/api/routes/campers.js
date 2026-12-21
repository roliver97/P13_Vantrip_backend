const {
  isAuth,
  isAdmin,
  isCamperOwnerOrAdmin,
  optionalAuth
} = require('../../middlewares/auth')
const uploadFile = require('../../middlewares/uploadFile')
const {
  createCamper,
  getCampers,
  getCamper,
  deleteCamper,
  updateCamper,
  deleteCamperImage,
  moderateCamper
} = require('../controllers/campers')

const campersRouter = require('express').Router()
require('../models/Camper')

//STATIC ROUTES
campersRouter.post('/', [isAuth, uploadFile.array('images', 8)], createCamper)
campersRouter.get('/', optionalAuth, getCampers)

//DYNAMIC ROUTES
campersRouter.get('/:id', optionalAuth, getCamper)
campersRouter.put(
  '/:id',
  [isAuth, isCamperOwnerOrAdmin, uploadFile.array('images', 8)],
  updateCamper
)

campersRouter.patch(
  '/:id/status',
  [isAuth, isCamperOwnerOrAdmin],
  moderateCamper
)
campersRouter.delete('/:id', [isAuth, isCamperOwnerOrAdmin], deleteCamper)
campersRouter.delete(
  '/:id/images',
  [isAuth, isCamperOwnerOrAdmin],
  deleteCamperImage
)

module.exports = campersRouter
