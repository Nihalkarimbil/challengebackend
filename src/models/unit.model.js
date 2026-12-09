import mongoose from "mongoose";

const unitSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80, unique: true },
  supportCount: { type: Number, default: 0, min: 0 },
  iswingcommittee: { type: Boolean, default: false },
  quota: {
    type: Number,
    default: null,
    min: 1,
    validate: { validator: (value) => value == null || Number.isSafeInteger(value), message: "quota must be a whole number" },
  },
}, { timestamps: true });

// Keep the existing collection so previously created units remain available.
export const Unit = mongoose.model("Unit", unitSchema, "teams");
