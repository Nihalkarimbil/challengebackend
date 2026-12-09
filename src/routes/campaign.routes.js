import { Router } from "express";
import { createSupporter, deleteSupporter, getStats, listSupporters } from "../controllers/campaign.controller.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { adjustSupportCount, createUnit, editUnit, listUnits } from "../controllers/unit.controller.js";

export const campaignRouter = Router();

campaignRouter.get("/stats", getStats);
campaignRouter.post("/supporters", requireAdmin, createSupporter);
campaignRouter.get("/supporters", requireAdmin, listSupporters);
campaignRouter.delete("/supporters/:id", requireAdmin, deleteSupporter);
campaignRouter.get("/units", requireAdmin, listUnits);
campaignRouter.post("/units", requireAdmin, createUnit);
campaignRouter.patch("/units/:name", requireAdmin, editUnit);
campaignRouter.post("/units/support-count", requireAdmin, adjustSupportCount);
