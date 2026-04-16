"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getActivity = exports.getHealth = exports.getStats = void 0;
const dashboard_service_1 = require("../services/dashboard.service");
const response_1 = require("../utils/response");
const getStats = async (req, res, next) => {
    try {
        const stats = await dashboard_service_1.DashboardService.getStats(req.user._id);
        (0, response_1.sendSuccess)(res, 200, stats);
    }
    catch (err) {
        next(err);
    }
};
exports.getStats = getStats;
const getHealth = async (req, res, next) => {
    try {
        const health = await dashboard_service_1.DashboardService.getHealth(req.user._id);
        (0, response_1.sendSuccess)(res, 200, health);
    }
    catch (err) {
        next(err);
    }
};
exports.getHealth = getHealth;
const getActivity = async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(500, parseInt(req.query.limit) || 50);
        const activity = await dashboard_service_1.DashboardService.getActivity(page, limit);
        (0, response_1.sendSuccess)(res, 200, activity);
    }
    catch (err) {
        next(err);
    }
};
exports.getActivity = getActivity;
