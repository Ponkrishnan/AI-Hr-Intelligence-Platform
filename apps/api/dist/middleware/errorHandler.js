"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const errorHandler = (err, req, res, next) => {
    if (req.log && typeof req.log.error === 'function') {
        req.log.error(err);
    }
    else {
        console.error('Unhandled Server Error:', err);
    }
    if (err instanceof errors_1.AppError) {
        return (0, response_1.sendError)(res, err.statusCode, err.code, err.message);
    }
    // Handle Mongoose CastError (invalid ObjectId, common for "" inputs)
    if (err.name === 'CastError') {
        return (0, response_1.sendError)(res, 400, 'INVALID_PARAMETER', `Invalid data provided for field: ${err.path}`);
    }
    // Handle MongoDB Unique Constraint violations (e.g. Field already exists)
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue || {}).join(', ');
        return (0, response_1.sendError)(res, 400, 'ALREADY_EXISTS', `An entry with this ${field || 'value'} already exists.`);
    }
    // Fallback for untracked server panics
    return (0, response_1.sendError)(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred on the server.');
};
exports.errorHandler = errorHandler;
