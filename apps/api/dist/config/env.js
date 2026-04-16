"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load .env from api directory (relative to built dist or src)
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../.env') });
const envSchema = zod_1.z.object({
    PORT: zod_1.z.string().default('4000'),
    NODE_ENV: zod_1.z.enum(['development', 'production', 'test']).default('development'),
    MONGODB_URI: zod_1.z.string().url(),
    JWT_SECRET: zod_1.z.string().min(10),
    GEMINI_API_KEY: zod_1.z.string().optional()
});
const parseResult = envSchema.safeParse(process.env);
if (!parseResult.success) {
    console.error("❌ Invalid environment variables:", parseResult.error.format());
    process.exit(1);
}
exports.env = parseResult.data;
