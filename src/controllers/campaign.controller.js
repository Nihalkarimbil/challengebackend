import { Supporter } from "../models/supporter.model.js";
import mongoose from "mongoose";
import { getUnitCounts } from "./unit.controller.js";

export async function getStats(req, res, next) {
  try {
    const units = await getUnitCounts();
    const acceptedCount = units.reduce((sum, unit) => sum + unit.count, 0);
    const topUnits = units.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 3).map(({ name, count }) => ({ name, count }));

    res.json({ acceptedCount, topUnits });
  } catch (error) {
    next(error);
  }
}

export async function createSupporter(req, res, next) {
  try {
    const unit = req.body?.unit;
    if (typeof unit !== "string" || !unit.trim() || unit.trim().length > 80) {
      return res.status(400).json({ error: "unit must be a string of 1 to 80 characters" });
    }

    const supporter = await Supporter.create({ unit: unit.trim().toUpperCase() });
    res.status(201).json({ id: supporter.id, unit: supporter.unit });
  } catch (error) {
    next(error);
  }
}

export async function listSupporters(req, res, next) {
  try {
    const supporters = await Supporter.find()
      .sort({ createdAt: -1, _id: -1 })
      .limit(100)
      .select("unit team createdAt")
      .lean();
    res.json({ supporters: supporters.map(({ _id, unit, team, createdAt }) => ({
      id: String(_id), unit: unit || team, createdAt,
    })) });
  } catch (error) {
    next(error);
  }
}

export async function deleteSupporter(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid supporter ID" });
    }
    const deleted = await Supporter.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Supporter not found" });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
