import mongoose from "mongoose";

const campaignStateSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  lastUpdatedAt: { type: Date, required: true },
});

export const CampaignState = mongoose.model("CampaignState", campaignStateSchema);

export async function recordCountUpdate() {
  await CampaignState.findOneAndUpdate(
    { key: "support-count" },
    { $set: { lastUpdatedAt: new Date() } },
    { upsert: true },
  );
}
