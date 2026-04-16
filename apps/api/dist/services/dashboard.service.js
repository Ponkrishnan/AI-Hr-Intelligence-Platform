"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const collectionMetadata_model_1 = require("../models/collectionMetadata.model");
const fieldMetadata_model_1 = require("../models/fieldMetadata.model");
const userGroup_model_1 = require("../models/userGroup.model");
const metricDefinition_model_1 = require("../models/metricDefinition.model");
const permission_service_1 = require("./permission.service");
const activity_service_1 = require("./activity.service");
class DashboardService {
    /**
     * GET /api/v1/dashboard/stats
     * Summary stat cards + documentation coverage breakdown per collection.
     * All figures computed live from the database and respect user permissions.
     */
    static async getStats(userId) {
        const userCtx = await permission_service_1.PermissionService.getResolutionContext(userId);
        const collections = await collectionMetadata_model_1.CollectionMetadata.find().lean();
        const allFields = await fieldMetadata_model_1.FieldMetadata.find().lean();
        let totalCollections = 0;
        let totalFields = 0;
        let documentedFields = 0;
        const coverageBreakdown = [];
        const readableCollIds = [];
        for (const coll of collections) {
            const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, coll.slug, false, userCtx);
            if (!resolved || !resolved.canRead)
                continue;
            readableCollIds.push(coll._id.toString());
            totalCollections++;
            const { allowed, denied } = resolved.effectiveFields;
            const collFields = allFields.filter(f => String(f.collectionId) === String(coll._id));
            // Filter to only permitted fields
            const permittedFields = collFields.filter(f => {
                if (denied.includes(f.fieldName))
                    return false;
                if (allowed.length > 0 && !allowed.includes(f.fieldName))
                    return false;
                return true;
            });
            const sfCount = permittedFields.length;
            const dfCount = permittedFields.filter(f => {
                const desc = f.manualDescription || f.aiDescription;
                return desc && desc.trim() !== '';
            }).length;
            totalFields += sfCount;
            documentedFields += dfCount;
            // Count records respecting row-level filters
            const rowQuery = permission_service_1.PermissionService.buildMongoQuery(resolved);
            let totalRecords = 0;
            try {
                const db = mongoose_1.default.connection.db;
                totalRecords = await db.collection(coll.slug).countDocuments(rowQuery);
            }
            catch (_) { /* collection may not exist yet */ }
            coverageBreakdown.push({
                _id: coll._id,
                collectionName: coll.name,
                slug: coll.slug,
                module: coll.module,
                schemaFields: sfCount,
                documentedFields: dfCount,
                coveragePercentage: sfCount === 0 ? 0 : Math.round((dfCount / sfCount) * 100),
                totalRecords
            });
        }
        const allMetrics = await metricDefinition_model_1.MetricDefinition.find().lean();
        const activeMetricsCount = allMetrics.filter(m => !m.collectionIds?.length ||
            m.collectionIds.some(id => readableCollIds.includes(id.toString()))).length;
        const userGroupsCount = await userGroup_model_1.UserGroup.countDocuments();
        return {
            totalCollections,
            totalFields,
            documentedFields,
            documentationCoverage: totalFields === 0 ? 0 : Math.round((documentedFields / totalFields) * 100),
            activeMetrics: activeMetricsCount,
            userGroups: userGroupsCount,
            coverageBreakdown
        };
    }
    /**
     * GET /api/v1/dashboard/health
     * Health alerts for: undocumented fields, metrics with no preview,
     * collections with no permissions assigned.
     */
    static async getHealth(userId) {
        const userCtx = await permission_service_1.PermissionService.getResolutionContext(userId);
        const collections = await collectionMetadata_model_1.CollectionMetadata.find().lean();
        const allFields = await fieldMetadata_model_1.FieldMetadata.find().lean();
        const undocumentedFields = [];
        const unassignedCollections = [];
        const readableCollIds = [];
        for (const coll of collections) {
            const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, coll.slug, false, userCtx);
            if (!resolved || !resolved.canRead)
                continue;
            readableCollIds.push(coll._id.toString());
            const { allowed, denied } = resolved.effectiveFields;
            const collFields = allFields.filter(f => String(f.collectionId) === String(coll._id));
            // Filter to only permitted fields
            const permittedFields = collFields.filter(f => {
                if (denied.includes(f.fieldName))
                    return false;
                if (allowed.length > 0 && !allowed.includes(f.fieldName))
                    return false;
                return true;
            });
            // Check for undocumented fields
            for (const f of permittedFields) {
                const desc = f.manualDescription || f.aiDescription;
                if (!desc || desc.trim() === '') {
                    undocumentedFields.push(`${coll.name}.${f.fieldName}`);
                }
            }
            // Check if any group grants read access to this collection
            const hasPermission = await userGroup_model_1.UserGroup.exists({
                'permissions.collectionId': coll._id,
                'permissions.canRead': true
            });
            if (!hasPermission) {
                unassignedCollections.push(coll.name);
            }
        }
        // Metrics with no preview — filtered to only metrics referencing accessible collections
        const allMetrics = await metricDefinition_model_1.MetricDefinition.find().lean();
        const readableMetrics = allMetrics.filter(m => !m.collectionIds?.length ||
            m.collectionIds.some(id => readableCollIds.includes(id.toString())));
        const metricsNoPreview = readableMetrics
            .filter(m => !m.lastComputedAt)
            .map(m => m.name);
        return {
            undocumentedFields,
            unassignedCollections,
            metricsNoPreview
        };
    }
    /**
     * GET /api/v1/dashboard/activity
     * Recent activity log — paginated, default 20 items.
     */
    static async getActivity(page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const [items, total] = await Promise.all([
            activity_service_1.ActivityService.getRecentActivity(limit, skip),
            activity_service_1.ActivityService.getActivityCount()
        ]);
        return {
            items,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        };
    }
}
exports.DashboardService = DashboardService;
