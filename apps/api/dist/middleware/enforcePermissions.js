"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enforceCollectionAccess = void 0;
const permission_service_1 = require("../services/permission.service");
const errors_1 = require("../utils/errors");
/**
 * Layer 1 — Collection Access
 * Resolves permissions for the collection specified either:
 *   - directly via `collectionName` factory param, OR
 *   - dynamically from `req.params.collectionName` or `req.query.collection`
 *
 * On pass: attaches `req.permissions` for downstream field/row enforcement.
 * On fail: returns HTTP 403 COLLECTION_ACCESS_DENIED immediately.
 *
 * Layer 2 — Field Access
 * Stored on `req.permissions.effectiveFields`.
 * Controllers MUST use `PermissionService.buildMongoProjection(req.permissions)`
 * to generate their MongoDB projection — never expose all fields blindly.
 * `PermissionService.assertFieldsAccessible(fields, req.permissions)` for explicit checks.
 *
 * Layer 3 — Row Access
 * Stored on `req.permissions.rowFilters`.
 * Controllers MUST use `PermissionService.buildMongoQuery(req.permissions)`
 * to generate their MongoDB filter — never return unfiltered documents.
 */
const enforceCollectionAccess = (collectionNameOrParam) => {
    return async (req, _res, next) => {
        try {
            if (!req.user) {
                return next(new errors_1.AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
            }
            // Superadmins bypass all permission checks
            if (req.user.role === 'platform_admin') {
                req.permissions = {
                    canRead: true,
                    effectiveFields: { allowed: [], denied: [] },
                    rowFilters: []
                };
                return next();
            }
            // Resolve collection name: static param > route param > query param
            const collName = collectionNameOrParam ||
                req.params.collectionName ||
                req.query.collection;
            if (!collName) {
                // No collection context — pass through (field/row checks N/A without collection)
                return next();
            }
            req.collectionName = collName;
            // Layer 1: Collection-level check (throws 403 if denied)
            const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(req.user._id, collName, true // throwOnDeny = true enforces server-side, frontend is never trusted
            );
            // Attach resolved context for Layer 2 (field) + Layer 3 (row) enforcement downstream
            req.permissions = resolved;
            next();
        }
        catch (err) {
            next(err);
        }
    };
};
exports.enforceCollectionAccess = enforceCollectionAccess;
