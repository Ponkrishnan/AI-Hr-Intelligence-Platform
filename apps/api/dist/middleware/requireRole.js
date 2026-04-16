"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRole = void 0;
const errors_1 = require("../utils/errors");
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(new errors_1.AppError(401, 'UNAUTHORIZED', 'User not authenticated.'));
        }
        if (!roles.includes(req.user.role)) {
            return next(new errors_1.AppError(403, 'FORBIDDEN', 'Insufficient role permissions for this action.'));
        }
        next();
    };
};
exports.requireRole = requireRole;
