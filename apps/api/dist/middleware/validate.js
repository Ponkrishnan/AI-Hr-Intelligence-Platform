"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRequest = void 0;
const zod_1 = require("zod");
const response_1 = require("../utils/response");
const validateRequest = (schema) => {
    return async (req, res, next) => {
        try {
            await schema.parseAsync({
                body: req.body,
                query: req.query,
                params: req.params,
            });
            return next();
        }
        catch (error) {
            if (error instanceof zod_1.ZodError) {
                const errorMsg = error.errors.map(e => e.message).join(', ');
                return (0, response_1.sendError)(res, 400, 'VALIDATION_ERROR', `Invalid request: ${errorMsg}`);
            }
            return next(error);
        }
    };
};
exports.validateRequest = validateRequest;
