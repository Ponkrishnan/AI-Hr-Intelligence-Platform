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
const access_controller_1 = require("../../controllers/access.controller");
const validate_1 = require("../../middleware/validate");
const auth_1 = require("../../middleware/auth");
const requireRole_1 = require("../../middleware/requireRole");
const schemas = __importStar(require("../../validators/access.validator"));
const router = (0, express_1.Router)();
router.use(auth_1.authenticateUser, (0, requireRole_1.requireRole)(['platform_admin', 'data_steward']));
// Groups
router.get('/groups', access_controller_1.getGroups);
router.post('/groups', (0, validate_1.validateRequest)(schemas.createGroupSchema), access_controller_1.createGroup);
router.put('/groups/:id', (0, validate_1.validateRequest)(schemas.updateGroupSchema), access_controller_1.updateGroup);
router.delete('/groups/:id', access_controller_1.deleteGroup);
// Members
router.put('/groups/:id/members', (0, validate_1.validateRequest)(schemas.updateGroupMembersSchema), access_controller_1.updateGroupMembers);
// Permissions
router.get('/groups/:id/permissions', access_controller_1.getGroupPermissions);
router.put('/groups/:id/permissions/:collId', (0, validate_1.validateRequest)(schemas.updatePermissionSchema), access_controller_1.updateCollectionPermission);
router.delete('/groups/:id/permissions/:collId', access_controller_1.deleteCollectionPermission);
// Users
router.get('/users', access_controller_1.getUsers);
router.post('/users', (0, validate_1.validateRequest)(schemas.createUserSchema), (0, requireRole_1.requireRole)(['platform_admin']), access_controller_1.createUser);
router.put('/users/:id', (0, validate_1.validateRequest)(schemas.updateUserSchema), access_controller_1.updateUser);
router.put('/users/:id/status', (0, validate_1.validateRequest)(schemas.updateUserStatusSchema), access_controller_1.updateUserStatus);
router.delete('/users/:id', access_controller_1.deleteUser);
exports.default = router;
