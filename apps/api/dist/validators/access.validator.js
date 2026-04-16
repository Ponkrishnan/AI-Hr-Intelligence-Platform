"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateUserStatusSchema = exports.updateUserSchema = exports.createUserSchema = exports.updatePermissionSchema = exports.updateGroupMembersSchema = exports.updateGroupSchema = exports.createGroupSchema = void 0;
const zod_1 = require("zod");
exports.createGroupSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z.string().min(2),
        description: zod_1.z.string().optional()
    })
});
exports.updateGroupSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        name: zod_1.z.string().min(2).optional(),
        description: zod_1.z.string().optional()
    })
});
exports.updateGroupMembersSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        userIds: zod_1.z.array(zod_1.z.string())
    })
});
const rowFilterSchema = zod_1.z.object({
    field: zod_1.z.string(),
    operator: zod_1.z.enum(['eq', 'neq', 'in', 'nin', 'gt', 'gte', 'lt', 'lte']),
    value: zod_1.z.any()
});
exports.updatePermissionSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string(), collId: zod_1.z.string() }),
    body: zod_1.z.object({
        canRead: zod_1.z.boolean(),
        allowedFields: zod_1.z.array(zod_1.z.string()).default([]),
        deniedFields: zod_1.z.array(zod_1.z.string()).default([]),
        rowFilters: zod_1.z.array(rowFilterSchema).default([])
    })
});
exports.createUserSchema = zod_1.z.object({
    body: zod_1.z.object({
        email: zod_1.z.string().email(),
        name: zod_1.z.string().optional(),
        password: zod_1.z.string().min(6),
        role: zod_1.z.enum(['platform_admin', 'data_steward', 'analyst', 'viewer']).default('viewer'),
        groupIds: zod_1.z.array(zod_1.z.string()).optional()
    })
});
exports.updateUserSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        role: zod_1.z.enum(['platform_admin', 'data_steward', 'analyst', 'viewer']).optional(),
        name: zod_1.z.string().optional(),
        groupIds: zod_1.z.array(zod_1.z.string()).optional()
    })
});
exports.updateUserStatusSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        status: zod_1.z.enum(['pending', 'active', 'rejected', 'blocked'])
    })
});
