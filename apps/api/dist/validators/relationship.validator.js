"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateRelationshipSchema = exports.createRelationshipSchema = void 0;
const zod_1 = require("zod");
exports.createRelationshipSchema = zod_1.z.object({
    body: zod_1.z.object({
        sourceCollectionId: zod_1.z.string().min(1),
        targetCollectionId: zod_1.z.string().min(1),
        sourceFieldId: zod_1.z.string().min(1),
        targetFieldId: zod_1.z.string().min(1),
        label: zod_1.z.string().optional(),
        relationshipType: zod_1.z.enum(['one-to-one', 'one-to-many', 'many-to-one']).default('one-to-many')
    })
});
exports.updateRelationshipSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        relationshipType: zod_1.z.enum(['one-to-one', 'one-to-many', 'many-to-one']).optional(),
        sourceFieldId: zod_1.z.string().optional(),
        targetFieldId: zod_1.z.string().optional(),
        label: zod_1.z.string().optional()
    })
});
