"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHealth = void 0;
const response_1 = require("../utils/response");
const mongoose_1 = __importDefault(require("mongoose"));
const getHealth = (req, res) => {
    const isDbConnected = mongoose_1.default.connection.readyState === 1;
    (0, response_1.sendSuccess)(res, 200, {
        status: isDbConnected ? 'UP' : 'DEGRADED',
        database: isDbConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
    });
};
exports.getHealth = getHealth;
