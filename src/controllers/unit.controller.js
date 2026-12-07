import { Unit } from "../models/unit.model.js";
import { Supporter } from "../models/supporter.model.js";
import { recordCountUpdate } from "../models/campaign-state.model.js";

const unitMatch = (name) => ({ $or: [{ unit: name }, { team: name }] });

export async function getUnitCounts() {
  const [savedUnits, counts] = await Promise.all([
    Unit.find().select("name supportCount").lean(),
    Supporter.aggregate([{ $group: { _id: { $ifNull: ["$unit", "$team"] }, count: { $sum: 1 } } }]),
  ]);
  const units = new Map(savedUnits.map(({ name, supportCount }) => [name, {
    name, count: supportCount || 0, adjustableCount: supportCount || 0,
  }]));
  for (const { _id, count } of counts) {
    if (!_id) continue;
    units.set(_id, {
      name: _id,
      count: (units.get(_id)?.count || 0) + count,
      adjustableCount: units.get(_id)?.adjustableCount || 0,
    });
  }
  return [...units.values()];
}

export async function listUnits(req, res, next) {
  try {
    const units = await getUnitCounts();
    res.json({ units: units.sort((a, b) => a.name.localeCompare(b.name)) });
  } catch (error) {
    next(error);
  }
}

export async function adjustSupportCount(req, res, next) {
  try {
    const suppliedName = req.body?.name;
    const count = req.body?.count;
    if (typeof suppliedName !== "string" || !suppliedName.trim() || suppliedName.trim().length > 80) {
      return res.status(400).json({ error: "Invalid unit name" });
    }
    if (!Number.isSafeInteger(count) || count === 0 || Math.abs(count) > 10000) {
      return res.status(400).json({ error: "count must be a nonzero integer from -10000 to 10000" });
    }
    const name = suppliedName.trim().toUpperCase();
    const [savedUnit, existingSupporters] = await Promise.all([
      Unit.exists({ name }), Supporter.exists(unitMatch(name)),
    ]);
    if (!savedUnit && !existingSupporters) return res.status(404).json({ error: "Unit not found" });
    const unit = count > 0
      ? await Unit.findOneAndUpdate(
        { name }, { $inc: { supportCount: count } }, { new: true, upsert: true },
      )
      : await Unit.findOneAndUpdate(
        { name, supportCount: { $gte: -count } },
        { $inc: { supportCount: count } },
        { new: true },
      );
    if (!unit) return res.status(409).json({ error: "Cannot subtract more than the manually added count" });
    const individualCount = await Supporter.countDocuments(unitMatch(name));
    await recordCountUpdate();
    res.json({ name, count: unit.supportCount + individualCount, adjustableCount: unit.supportCount });
  } catch (error) {
    next(error);
  }
}

export async function createUnit(req, res, next) {
  try {
    const supplied = req.body?.name;
    if (typeof supplied !== "string" || !supplied.trim() || supplied.trim().length > 80) {
      return res.status(400).json({ error: "name must be a string of 1 to 80 characters" });
    }
    const name = supplied.trim().toUpperCase();
    if (await Supporter.exists(unitMatch(name))) {
      return res.status(409).json({ error: "Unit already exists" });
    }
    const unit = await Unit.create({ name });
    res.status(201).json({ name: unit.name, count: 0, adjustableCount: 0 });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "Unit already exists" });
    next(error);
  }
}
