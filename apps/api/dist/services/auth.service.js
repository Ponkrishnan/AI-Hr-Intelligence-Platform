"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const user_model_1 = require("../models/user.model");
const errors_1 = require("../utils/errors");
const env_1 = require("../config/env");
class AuthService {
    static async register(email, passwordString, name) {
        const existingUser = await user_model_1.User.findOne({ email });
        if (existingUser)
            throw new errors_1.AppError(400, 'BAD_REQUEST', 'Email already in use');
        const passwordHash = await bcryptjs_1.default.hash(passwordString, 10);
        const user = await user_model_1.User.create({
            email,
            name,
            passwordHash,
            role: 'viewer',
            status: 'pending' // Default strict lifecycle
        });
        return {
            id: user._id,
            email: user.email,
            status: user.status
        };
    }
    static async login(email, passwordString) {
        const user = await user_model_1.User.findOne({ email });
        if (!user)
            throw new errors_1.AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
        const isMatch = await bcryptjs_1.default.compare(passwordString, user.passwordHash);
        if (!isMatch)
            throw new errors_1.AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
        if (user.status === 'pending')
            throw new errors_1.AppError(403, 'FORBIDDEN', 'Account is pending administrator approval');
        if (user.status === 'blocked')
            throw new errors_1.AppError(403, 'FORBIDDEN', 'Account has been blocked');
        if (user.status === 'rejected')
            throw new errors_1.AppError(403, 'FORBIDDEN', 'Account request was rejected');
        const token = jsonwebtoken_1.default.sign({ userId: user._id.toString(), role: user.role }, env_1.env.JWT_SECRET, { expiresIn: '12h' });
        return {
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                status: user.status
            },
            token
        };
    }
    static async getMe(userId) {
        const user = await user_model_1.User.findById(userId).select('-passwordHash');
        if (!user)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'User not found');
        return user;
    }
}
exports.AuthService = AuthService;
