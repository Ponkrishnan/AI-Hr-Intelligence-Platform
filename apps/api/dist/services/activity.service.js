"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivityService = void 0;
const activityLog_model_1 = require("../models/activityLog.model");
class ActivityService {
    static async logActivity(userId, action, resource, details) {
        try {
            await activityLog_model_1.ActivityLog.create({ userId, action, resource, details });
        }
        catch (e) {
            console.error('Failed to log activity', e);
        }
    }
    static async getRecentActivity(limit = 20, skip = 0) {
        return activityLog_model_1.ActivityLog.find()
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('userId', 'email name role')
            .lean();
    }
    static async getActivityCount() {
        return activityLog_model_1.ActivityLog.countDocuments();
    }
}
exports.ActivityService = ActivityService;
