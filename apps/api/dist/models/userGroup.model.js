"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserGroup = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const RowFilterSchema = new mongoose_1.Schema({
    field: { type: String, required: true },
    operator: {
        type: String,
        enum: ['eq', 'neq', 'in', 'nin', 'gt', 'gte', 'lt', 'lte'],
        required: true
    },
    value: { type: mongoose_1.Schema.Types.Mixed, required: true }
}, { _id: false });
const CollectionPermissionSchema = new mongoose_1.Schema({
    collectionId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'CollectionMetadata', required: true },
    canRead: { type: Boolean, default: false },
    allowedFields: [{ type: String }],
    deniedFields: [{ type: String }],
    rowFilters: { type: [RowFilterSchema], default: [] }
}, { _id: false });
const UserGroupSchema = new mongoose_1.Schema({
    name: { type: String, required: true, unique: true },
    description: { type: String },
    members: { type: [mongoose_1.Schema.Types.ObjectId], ref: 'User', default: [] },
    permissions: { type: [CollectionPermissionSchema], default: [] }
}, { timestamps: true });
exports.UserGroup = mongoose_1.default.model('UserGroup', UserGroupSchema, 'usergroups');
