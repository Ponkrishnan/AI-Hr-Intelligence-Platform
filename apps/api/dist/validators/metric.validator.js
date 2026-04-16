"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateFormulaSchema = exports.metricFormulaSchema = exports.metricUpdateSchema = exports.metricSchema = void 0;
const zod_1 = require("zod");
exports.metricSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z.string().min(2),
        formula: zod_1.z.string().min(2),
        baseCollection: zod_1.z.string().min(1),
        description: zod_1.z.string().optional(),
        category: zod_1.z.string().optional()
    })
});
exports.metricUpdateSchema = zod_1.z.object({
    params: zod_1.z.object({ id: zod_1.z.string() }),
    body: zod_1.z.object({
        name: zod_1.z.string().min(2).optional(),
        formula: zod_1.z.string().min(2).optional(),
        baseCollection: zod_1.z.string().min(1).optional(),
        description: zod_1.z.string().optional(),
        category: zod_1.z.string().optional()
    })
});
exports.metricFormulaSchema = zod_1.z.object({
    body: zod_1.z.object({
        formula: zod_1.z.string().min(2)
    })
});
exports.generateFormulaSchema = zod_1.z.object({
    body: zod_1.z.object({
        prompt: zod_1.z.string().min(5, 'Prompt must be at least 5 characters long')
    })
});
