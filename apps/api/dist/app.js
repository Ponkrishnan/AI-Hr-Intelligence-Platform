"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const pino_http_1 = __importDefault(require("pino-http"));
const v1_1 = __importDefault(require("./routes/v1"));
const errorHandler_1 = require("./middleware/errorHandler");
const app = (0, express_1.default)();
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use((0, pino_http_1.default)({
    transport: {
        target: 'pino-pretty',
        options: { colorize: true }
    }
}));
// API v1 mounting
app.use('/api/v1', v1_1.default);
// Standardized error barrier catching all unhandled next(err) invocations
app.use(errorHandler_1.errorHandler);
exports.default = app;
