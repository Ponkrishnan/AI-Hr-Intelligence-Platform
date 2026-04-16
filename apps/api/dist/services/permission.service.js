"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PermissionService = void 0;
const user_model_1 = require("../models/user.model");
const userGroup_model_1 = require("../models/userGroup.model");
const collectionMetadata_model_1 = require("../models/collectionMetadata.model");
const errors_1 = require("../utils/errors");
class PermissionService {
    static async getResolutionContext(userId) {
        const user = await user_model_1.User.findById(userId).lean();
        if (!user)
            throw new errors_1.AppError(401, 'UNAUTHORIZED', 'User not found');
        const groups = await userGroup_model_1.UserGroup.find({ members: userId }).lean();
        return { user, groups };
    }
    /**
     * Translates a single RowFilter into a MongoDB query clause.
     * Supports all 8 operators defined in the spec:
     * eq | neq | in | nin | gt | gte | lt | lte
     */
    static parseOperator(filter) {
        const { field, operator, value } = filter;
        switch (operator) {
            case 'eq': return { [field]: { $eq: value } };
            case 'neq': return { [field]: { $ne: value } };
            case 'in': return { [field]: { $in: Array.isArray(value) ? value : [value] } };
            case 'nin': return { [field]: { $nin: Array.isArray(value) ? value : [value] } };
            case 'gt': return { [field]: { $gt: value } };
            case 'gte': return { [field]: { $gte: value } };
            case 'lt': return { [field]: { $lt: value } };
            case 'lte': return { [field]: { $lte: value } };
            default: return {};
        }
    }
    /**
     * Combines multiple RowFilter conditions with $and semantics.
     * This means a row must satisfy ALL conditions from the same permission entry.
     * Multiple groups' permissions are combined with $or (user gets the union of all group grants).
     */
    static transformFiltersToMongo(filters) {
        if (!filters || filters.length === 0)
            return {};
        const clauses = filters.map(f => this.parseOperator(f));
        if (clauses.length === 1)
            return clauses[0];
        return { $and: clauses };
    }
    /**
     * Resolves the effective permissions for a user against a specific collection.
     * Merges permissions from ALL groups the user belongs to (union semantics):
     * - canRead: true if ANY group grants read
     * - allowedFields: union of all groups' allowedFields
     * - deniedFields: union of all groups' deniedFields (applied after allowed)
     * - rowFilters: $or across all groups' filter conditions (user sees rows matching any group)
     */
    static async resolveCollectionPermissions(userId, collectionSlug, throwOnDeny = true, ctx, collectionMetadata) {
        const user = ctx ? ctx.user : await user_model_1.User.findById(userId).lean();
        if (!user)
            throw new errors_1.AppError(401, 'UNAUTHORIZED', 'User not found');
        // platform_admin bypasses all permission checks — full unrestricted access
        if (user.role === 'platform_admin') {
            return { canRead: true, effectiveFields: { allowed: [], denied: [] }, rowFilters: [] };
        }
        const groups = ctx ? ctx.groups : await userGroup_model_1.UserGroup.find({ members: userId }).lean();
        const collection = collectionMetadata || await collectionMetadata_model_1.CollectionMetadata.findOne({ slug: collectionSlug }).lean();
        if (!collection) {
            if (throwOnDeny)
                throw new errors_1.AppError(404, 'NOT_FOUND', `Collection not found: ${collectionSlug}`);
            return null;
        }
        let canRead = false;
        let allowedAll = false;
        const allowedSet = new Set();
        const deniedSet = new Set();
        const groupRowFilters = []; // each entry = one group's combined filter
        for (const group of groups) {
            if (!group.permissions)
                continue;
            const perm = group.permissions.find((p) => p.collectionId?.toString() === collection._id.toString());
            if (perm && perm.canRead) {
                canRead = true;
                // Field-level: union of all allowed fields across groups
                if (!perm.allowedFields || perm.allowedFields.length === 0) {
                    allowedAll = true; // at least one group grants all fields
                }
                else {
                    perm.allowedFields.forEach((f) => allowedSet.add(f));
                }
                // Denied fields always apply
                if (perm.deniedFields) {
                    perm.deniedFields.forEach((f) => deniedSet.add(f));
                }
                // Row-level: collect each group's combined filter as an $or branch
                if (perm.rowFilters && perm.rowFilters.length > 0) {
                    groupRowFilters.push(this.transformFiltersToMongo(perm.rowFilters));
                }
                else {
                    // This group grants full row access — no filter means all rows visible
                    groupRowFilters.push({});
                }
            }
        }
        if (!canRead) {
            if (throwOnDeny) {
                throw new errors_1.AppError(403, 'COLLECTION_ACCESS_DENIED', `Access denied for collection: ${collectionSlug}`);
            }
            return null;
        }
        return {
            canRead: true,
            effectiveFields: {
                allowed: allowedAll ? [] : Array.from(allowedSet),
                denied: Array.from(deniedSet)
            },
            rowFilters: groupRowFilters
        };
    }
    /**
     * Builds the MongoDB $match query for row-level filtering.
     * Uses $or semantics: rows visible to ANY group the user belongs to are returned.
     * If any group has no row restrictions, the entire collection is visible.
     */
    static buildMongoQuery(resolved) {
        if (resolved.rowFilters.length === 0)
            return {};
        // If any group grants full row access (empty filter object), no restriction applies
        const hasFullAccess = resolved.rowFilters.some(f => Object.keys(f).length === 0);
        if (hasFullAccess)
            return {};
        return { $or: resolved.rowFilters };
    }
    /**
     * Builds the MongoDB projection for field-level filtering.
     * allowedFields: whitelist (only include specified fields)
     * deniedFields:  blacklist (exclude specified fields; overrides allowedFields)
     * empty allowedFields = all fields permitted (zero projection = include everything except denied)
     *
     * IMPORTANT: MongoDB does NOT allow mixing inclusion (1) and exclusion (0) in
     * the same projection (except for _id). When both allowed and denied lists exist,
     * we use inclusion-only mode and simply omit the denied fields from the whitelist.
     */
    static buildMongoProjection(resolved) {
        const { allowed, denied } = resolved.effectiveFields;
        const projection = {};
        if (allowed.length > 0) {
            // Whitelist mode: include only allowed fields, minus any denied
            const effectiveAllowed = allowed.filter(f => !denied.includes(f));
            effectiveAllowed.forEach(f => { projection[f] = 1; });
            // Always include _id in whitelist mode (MongoDB allows _id: 1 alongside inclusions)
            projection['_id'] = 1;
        }
        else {
            // Blacklist-only mode: exclude denied fields (no whitelist constraint)
            denied.forEach(f => { projection[f] = 0; });
        }
        return projection;
    }
    /**
     * Asserts that a set of explicitly requested fields are accessible.
     * Used when a query/formula references specific field names.
     * Throws HTTP 403 FIELD_ACCESS_DENIED if any field is restricted.
     */
    static assertFieldsAccessible(requestedFields, resolved) {
        const { allowed, denied } = resolved.effectiveFields;
        for (const field of requestedFields) {
            if (denied.includes(field)) {
                throw new errors_1.AppError(403, 'FIELD_ACCESS_DENIED', `Access to field '${field}' is denied.`);
            }
            if (allowed.length > 0 && !allowed.includes(field)) {
                throw new errors_1.AppError(403, 'FIELD_ACCESS_DENIED', `Field '${field}' is not in the allowed set.`);
            }
        }
    }
}
exports.PermissionService = PermissionService;
