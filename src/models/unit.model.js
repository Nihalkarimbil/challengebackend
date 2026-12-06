import mongoose from "mongoose";

const unitSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80, unique: true },
  supportCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

// Keep the existing collection so previously created units remain available.
export const Unit = mongoose.model("Unit", unitSchema, "teams");
