import mongoose from "mongoose";

const supporterSchema = new mongoose.Schema(
  {
    unit: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    // Read older records without changing their stored shape.
    team: { type: String, trim: true, maxlength: 80 },
  },
  { timestamps: true }
);

supporterSchema.index({ unit: 1 });
supporterSchema.index({ team: 1 });

export const Supporter = mongoose.model("Supporter", supporterSchema);
