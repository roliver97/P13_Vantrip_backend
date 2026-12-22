const mongoose = require('mongoose')

const camperSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    modelName: { type: String, required: true, trim: true },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    defaultPricePerDay: { type: Number, required: true, min: 0 }, // e.g.: 95€
    cleaningFee: { type: Number, default: 30, min: 0 },
    weeklyDiscount: { type: Number, default: 10, min: 0, max: 100 },
    seasonalPricing: [
      {
        seasonName: { type: String }, // e.g.: Summer / August ...
        startDate: { type: Date },
        endDate: { type: Date },
        seasonalPricePerDay: { type: Number } // e.g.: 130€ instead of 95€
      }
    ],
    capacity: {
      type: Number,
      required: true,
      min: [1, 'Capacity must be at least 1 person.'],
      max: [10, 'Capacity cannot exceed 10 people.'],
      validate: {
        validator: Number.isInteger,
        message: 'Capacity must be an integer.'
      }
    },
    description: { type: String, required: true, trim: true },
    images: {
      type: [String],
      required: [true, 'Images are required'],
      validate: [
        {
          validator: function (arr) {
            return Array.isArray(arr) && arr.length > 0
          },
          message: 'At least one camper image is required ⚠️'
        },
        {
          validator: function (arr) {
            return Array.isArray(arr) && arr.length <= 8
          },
          message: 'A camper cannot have more than 8 images in total 🚫'
        }
      ]
    },
    location: { type: String, required: true },
    province: { type: String, trim: true },
    coordinates: {
      type: [Number], // [longitude, latitude] -> ex. [3.1333, 42.1258]
      default: undefined
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'workshop', 'discontinued'],
      default: 'pending'
    }, //  not applicable to conflicts between bookings
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, default: '' }
  },
  { timestamps: true, collection: 'campers' }
)

camperSchema.index({ status: 1, createdAt: -1 })

const Camper = mongoose.model('Camper', camperSchema, 'campers')
module.exports = Camper
