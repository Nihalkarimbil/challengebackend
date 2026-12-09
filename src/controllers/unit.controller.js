import { Unit } from "../models/unit.model.js";
import { Supporter } from "../models/supporter.model.js";
import { recordCountUpdate } from "../models/campaign-state.model.js";

const unitMatch = (name) => ({ $or: [{ unit: name }, { unit: null, team: name }] });
const validQuota = (quota) => quota === null || (Number.isSafeInteger(quota) && quota > 0);

export async function getUnitCounts() {
  const [savedUnits, counts] = await Promise.all([
    Unit.find().select("name supportCount iswingcommittee quota").lean(),
    Supporter.aggregate([{ $group: { _id: { $ifNull: ["$unit", "$team"] }, count: { $sum: 1 } } }]),
  ]);
  const units = new Map(savedUnits.map(({ name, supportCount, iswingcommittee, quota }) => [name, {
    name, count: supportCount || 0, adjustableCount: supportCount || 0,
    iswingcommittee: iswingcommittee === true,
    quota: quota ?? null,
  }]));
  for (const { _id, count } of counts) {
    if (!_id) continue;
    units.set(_id, {
      name: _id,
      count: (units.get(_id)?.count || 0) + count,
      adjustableCount: units.get(_id)?.adjustableCount || 0,
      iswingcommittee: units.get(_id)?.iswingcommittee || false,
      quota: units.get(_id)?.quota ?? null,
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
    res.json({ name, count: unit.supportCount + individualCount, adjustableCount: unit.supportCount, iswingcommittee: unit.iswingcommittee === true, quota: unit.quota ?? null });
  } catch (error) {
    next(error);
  }
}

export async function createUnit(req, res, next) {
  try {
    const supplied = req.body?.name;
    const iswingcommittee = req.body?.iswingcommittee ?? false;
    const quota = req.body?.quota ?? null;
    if (typeof supplied !== "string" || !supplied.trim() || supplied.trim().length > 80) {
      return res.status(400).json({ error: "name must be a string of 1 to 80 characters" });
    }
    if (typeof iswingcommittee !== "boolean") {
      return res.status(400).json({ error: "iswingcommittee must be a boolean" });
    }
    if (!validQuota(quota)) {
      return res.status(400).json({ error: "quota must be a positive whole number or null" });
    }
    const name = supplied.trim().toUpperCase();
    if (await Supporter.exists(unitMatch(name))) {
      return res.status(409).json({ error: "Unit already exists" });
    }
    const unit = await Unit.create({ name, iswingcommittee, quota });
    res.status(201).json({ name: unit.name, count: 0, adjustableCount: 0, iswingcommittee: unit.iswingcommittee, quota: unit.quota ?? null });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "Unit already exists" });
    next(error);
  }
}

export async function editUnit(req, res, next) {
  try {
    const oldName = req.params.name?.trim().toUpperCase();
    const suppliedName = req.body?.name;
    const iswingcommittee = req.body?.iswingcommittee;
    const quota = req.body?.quota;
    if (!oldName || oldName.length > 80 || typeof suppliedName !== "string" || !suppliedName.trim() || suppliedName.trim().length > 80) {
      return res.status(400).json({ error: "name must be a string of 1 to 80 characters" });
    }
    if (typeof iswingcommittee !== "boolean") {
      return res.status(400).json({ error: "iswingcommittee must be a boolean" });
    }
    if (!validQuota(quota)) {
      return res.status(400).json({ error: "quota must be a positive whole number or null" });
    }

    const name = suppliedName.trim().toUpperCase();
    const [savedUnit, hasSupporters] = await Promise.all([
      Unit.findOne({ name: oldName }), Supporter.exists(unitMatch(oldName)),
    ]);
    if (!savedUnit && !hasSupporters) return res.status(404).json({ error: "Unit not found" });
    if (name !== oldName) {
      const [conflictingUnit, conflictingSupporters] = await Promise.all([
        Unit.exists({ name }), Supporter.exists(unitMatch(name)),
      ]);
      if (conflictingUnit || conflictingSupporters) return res.status(409).json({ error: "Unit already exists" });
    }

    const unit = savedUnit
      ? await Unit.findOneAndUpdate({ name: oldName }, { $set: { name, iswingcommittee, quota } }, { new: true, runValidators: true })
      : await Unit.create({ name, iswingcommittee, quota });
    if (!unit) return res.status(409).json({ error: "Unit changed while editing" });

    if (name !== oldName) {
      await Supporter.updateMany({ unit: oldName }, { $set: { unit: name } });
      await Supporter.updateMany({ unit: null, team: oldName }, { $set: { unit: name, team: name } });
    }
    const individualCount = await Supporter.countDocuments(unitMatch(name));
    res.json({ name, count: unit.supportCount + individualCount, adjustableCount: unit.supportCount, iswingcommittee: unit.iswingcommittee, quota: unit.quota ?? null });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "Unit already exists" });
    next(error);
  }
}
