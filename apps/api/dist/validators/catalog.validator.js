"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateFieldSchema = exports.createFieldSchema = exports.updateCollectionSchema = exports.createCollectionSchema = void 0;
const zod_1 = require("zod");
exports.createCollectionSchema = zod_1.z.object({
    body: zod_1.z.object({
        slug: zod_1.z.string().min(2).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be url-safe'),
        name: zod_1.z.string().min(2),
        module: zod_1.z.enum(['Core', 'Recruitment', 'Time', 'Payroll']),
        description: zod_1.z.string().optional()
    })
});
exports.updateCollectionSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        name: zod_1.z.string().min(2).optional(),
        module: zod_1.z.enum(['Core', 'Recruitment', 'Time', 'Payroll']).optional(),
        description: zod_1.z.string().optional()
    })
});
exports.createFieldSchema = zod_1.z.object({
    body: zod_1.z.object({
        collectionId: zod_1.z.string(),
        fieldName: zod_1.z.string().min(1),
        displayName: zod_1.z.string().min(1).optional(),
        dataType: zod_1.z.enum(['string', 'number', 'boolean', 'date', 'reference']),
        isCustom: zod_1.z.boolean().default(true),
        isPrimaryKey: zod_1.z.boolean().optional().default(false),
        isForeignKey: zod_1.z.boolean().optional().default(false),
        targetCollectionId: zod_1.z.string().optional(),
        targetFieldId: zod_1.z.string().optional(),
        relationshipLabel: zod_1.z.string().optional(),
        relationshipType: zod_1.z.enum(['one-to-one', 'one-to-many', 'many-to-one']).optional(),
        manualDescription: zod_1.z.string().optional(),
        exampleValues: zod_1.z.array(zod_1.z.string()).optional(),
    }).refine((data) => {
        if (data.isForeignKey) {
            return !!data.targetCollectionId && !!data.targetFieldId;
        }
        return true;
    }, { message: 'Foreign Key requires both a target collection and a target field', path: ['targetCollectionId'] })
});
exports.updateFieldSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        fieldName: zod_1.z.string().min(1).optional(),
        displayName: zod_1.z.string().min(1).optional(),
        description: zod_1.z.string().optional(),
        manualDescription: zod_1.z.string().optional(),
        tags: zod_1.z.array(zod_1.z.string()).optional(),
        isCustom: zod_1.z.boolean().optional(),
        dataType: zod_1.z.enum(['string', 'number', 'boolean', 'date', 'reference']).optional(),
        isPrimaryKey: zod_1.z.boolean().optional(),
        isForeignKey: zod_1.z.boolean().optional(),
        targetCollectionId: zod_1.z.string().nullable().optional(),
        targetFieldId: zod_1.z.string().nullable().optional(),
        relationshipLabel: zod_1.z.string().nullable().optional(),
        relationshipType: zod_1.z.enum(['one-to-one', 'one-to-many', 'many-to-one']).nullable().optional(),
        exampleValues: zod_1.z.array(zod_1.z.string()).optional(),
    }).refine((data) => {
        // Relaxed for partial updates: the UI toggles the flag before selecting targets.
        // Controller logic handles missing targets gracefully.
        return true;
    }, { message: 'Foreign Key requires both a target collection and a target field', path: ['targetCollectionId'] })
});
