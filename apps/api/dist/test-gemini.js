"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const generative_ai_1 = require("@google/generative-ai");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../.env') });
const apiKey = process.env.GEMINI_API_KEY;
console.log('API Key present:', !!apiKey);
if (apiKey) {
    console.log('Key length:', apiKey.length);
    console.log('Key prefix:', apiKey.substring(0, 7));
}
async function testGemini() {
    if (!apiKey) {
        console.error('No API key found in .env');
        return;
    }
    try {
        const genAI = new generative_ai_1.GoogleGenerativeAI(apiKey);
        console.log(`Testing model: gemini-2.5-flash...`);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const result = await model.generateContent('Say ping');
        console.log(`Success with gemini-2.5-flash! Response:`, result.response.text());
    }
    catch (err) {
        console.error('Gemini diagnostic failed:');
        console.error(err.message);
    }
}
testGemini();
