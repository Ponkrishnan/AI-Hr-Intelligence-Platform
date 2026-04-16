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
exports.FieldMetadata = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const FieldMetadataSchema = new mongoose_1.Schema({
    collectionId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'CollectionMetadata', required: true },
    fieldName: { type: String, required: true },
    displayName: { type: String, required: true },
    dataType: { type: String, required: true },
    isCustom: { type: Boolean, default: false },
    isPrimaryKey: { type: Boolean, default: false },
    isForeignKey: { type: Boolean, default: false },
    targetCollectionId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'CollectionMetadata' },
    targetFieldId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'FieldMetadata' },
    relationshipLabel: { type: String },
    relationshipType: { type: String, enum: ['one-to-one', 'one-to-many', 'many-to-one'] },
    aiDescription: { type: String },
    manualDescription: { type: String },
    descriptionSource: { type: String, enum: ['ai', 'manual', 'none'], default: 'none' },
    exampleValues: { type: [String], default: [] },
    tags: { type: [String], default: [] },
}, { timestamps: true });
FieldMetadataSchema.index({ collectionId: 1, fieldName: 1 }, { unique: true });
FieldMetadataSchema.index({ fieldName: 'text', displayName: 'text', aiDescription: 'text', manualDescription: 'text', tags: 'text' });
exports.FieldMetadata = mongoose_1.default.model('FieldMetadata', FieldMetadataSchema, 'fields');
