"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const catalog_controller_1 = require("../../controllers/catalog.controller");
const validate_1 = require("../../middleware/validate");
const auth_1 = require("../../middleware/auth");
const requireRole_1 = require("../../middleware/requireRole");
const schemas = __importStar(require("../../validators/catalog.validator"));
const router = (0, express_1.Router)();
router.use(auth_1.authenticateUser);
// Dictionary — Layer 1+2 enforced inside getDictionary via PermissionService per-collection
router.get('/dictionary', catalog_controller_1.getDictionary);
// Collections — Layer 1 enforced by service; Layer 2+3 applied per collection
router.get('/collections', catalog_controller_1.getCollections);
// Single collection — all three layers enforced:
// Layer 1: collection access check
// Layer 2: field projection applied (permittedFields)
// Layer 3: row-count scoped to row query
router.get('/collections/:id', catalog_controller_1.getCollectionById);
router.post('/collections', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), (0, validate_1.validateRequest)(schemas.createCollectionSchema), catalog_controller_1.createCollection);
router.put('/collections/:id', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), (0, validate_1.validateRequest)(schemas.updateCollectionSchema), catalog_controller_1.updateCollection);
router.delete('/collections/:id', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), catalog_controller_1.deleteCollection);
// ── Field routes ─────────────────────────────────────────────────────────────
// Bulk backfill — must come BEFORE /:id routes to avoid route collision
router.post('/fields/bulk-generate-descriptions', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), catalog_controller_1.bulkGenerateDescriptions);
router.post('/fields', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), (0, validate_1.validateRequest)(schemas.createFieldSchema), catalog_controller_1.createField);
// Single field read — Layer 1+2 enforced inside getPermittedFieldById
router.get('/fields/:id', catalog_controller_1.getFieldById);
router.put('/fields/:id', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), (0, validate_1.validateRequest)(schemas.updateFieldSchema), catalog_controller_1.updateField);
router.delete('/fields/:id', (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']), catalog_controller_1.deleteField);
// Re-generate description on demand — available to any authenticated user who can view the field
router.post('/fields/:id/generate-description', catalog_controller_1.generateFieldDescription);
exports.default = router;
