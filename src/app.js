import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { campaignRouter } from "./routes/campaign.routes.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

export const app = express();

app.disable("x-powered-by");
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json({ limit: "16kb" }));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/campaign", campaignRouter);

app.use(notFound);
app.use(errorHandler);
