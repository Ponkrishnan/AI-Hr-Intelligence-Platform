"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendError = exports.sendSuccess = void 0;
const sendSuccess = (res, statusCode, data, message) => {
    res.status(statusCode).json({
        success: true,
        message,
        data
    });
};
exports.sendSuccess = sendSuccess;
const sendError = (res, statusCode, code, message) => {
    res.status(statusCode).json({
        error: {
            code,
            message
        }
    });
};
exports.sendError = sendError;
