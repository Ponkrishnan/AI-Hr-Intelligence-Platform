"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_controller_1 = require("../../controllers/data.controller");
const auth_1 = require("../../middleware/auth");
const enforcePermissions_1 = require("../../middleware/enforcePermissions");
const router = (0, express_1.Router)();
// Secure all data endpoints explicitly
router.use(auth_1.authenticateUser);
/**
 * Endpoint dynamically fetching data payload bounds dynamically through native middlewares
 * - Layer 1 is hit inside `enforceCollectionAccess()` inherently mapping the path `collectionName`
 * - Layers 2 and 3 natively map logic within the controller organically!
 */
router.get('/:collectionName', (0, enforcePermissions_1.enforceCollectionAccess)(), data_controller_1.getCollectionData);
exports.default = router;
