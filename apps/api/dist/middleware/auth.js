"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateUser = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const errors_1 = require("../utils/errors");
const env_1 = require("../config/env");
const user_model_1 = require("../models/user.model");
const authenticateUser = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return next(new errors_1.AppError(401, 'UNAUTHORIZED', 'Missing or invalid authentication token.'));
        }
        const token = authHeader.split(' ')[1];
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        const user = await user_model_1.User.findById(decoded.userId).lean();
        if (!user) {
            return next(new errors_1.AppError(401, 'UNAUTHORIZED', 'User associated with token no longer exists.'));
        }
        req.user = user;
        next();
    }
    catch (err) {
        if (err instanceof jsonwebtoken_1.default.JsonWebTokenError) {
            return next(new errors_1.AppError(401, 'UNAUTHORIZED', 'Invalid token.'));
        }
        next(err);
    }
};
exports.authenticateUser = authenticateUser;
