"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMe = exports.login = exports.register = void 0;
const auth_service_1 = require("../services/auth.service");
const response_1 = require("../utils/response");
const register = async (req, res, next) => {
    try {
        const { email, password, name } = req.body;
        const result = await auth_service_1.AuthService.register(email, password, name);
        (0, response_1.sendSuccess)(res, 201, result, 'Registration successful. Awaiting admin approval.');
    }
    catch (error) {
        next(error);
    }
};
exports.register = register;
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const result = await auth_service_1.AuthService.login(email, password);
        (0, response_1.sendSuccess)(res, 200, result);
    }
    catch (error) {
        next(error);
    }
};
exports.login = login;
const getMe = async (req, res, next) => {
    try {
        const user = await auth_service_1.AuthService.getMe(req.user._id);
        (0, response_1.sendSuccess)(res, 200, user);
    }
    catch (error) {
        next(error);
    }
};
exports.getMe = getMe;
