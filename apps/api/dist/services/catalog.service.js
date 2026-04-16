"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CatalogService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const collectionMetadata_model_1 = require("../models/collectionMetadata.model");
const fieldMetadata_model_1 = require("../models/fieldMetadata.model");
const permission_service_1 = require("./permission.service");
const llm_service_1 = require("./llm.service");
const sync_service_1 = require("./sync.service");
const activity_service_1 = require("./activity.service");
const errors_1 = require("../utils/errors");
class CatalogService {
    static async getPermittedCollections(userId) {
        const userCtx = await permission_service_1.PermissionService.getResolutionContext(userId);
        const collections = await collectionMetadata_model_1.CollectionMetadata.find().lean();
        const permitted = [];
        const allFields = await fieldMetadata_model_1.FieldMetadata.find().lean();
        for (const coll of collections) {
            // Layer 1: Collection access
            const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, coll.slug, false, userCtx, coll);
            if (resolved && resolved.canRead) {
                const { allowed, denied } = resolved.effectiveFields;
                const collFields = allFields.filter(f => String(f.collectionId) === String(coll._id));
                // Layer 2: Count only permitted fields
                const permittedCount = collFields.filter(f => {
                    if (denied.includes(f.fieldName))
                        return false;
                    if (allowed.length > 0 && !allowed.includes(f.fieldName))
                        return false;
                    return true;
                }).length;
                const db = fieldMetadata_model_1.FieldMetadata.db.db;
                // Layer 3: Count only row-accessible documents
                const rowQuery = permission_service_1.PermissionService.buildMongoQuery(resolved);
                const estimatedRecords = db
                    ? await db.collection(coll.slug).countDocuments(rowQuery).catch(() => 0)
                    : 0;
                permitted.push({ ...coll, fieldCount: permittedCount, estimatedRecords });
            }
        }
        const grouped = permitted.reduce((acc, curr) => {
            const m = curr.module || 'Other';
            if (!acc[m])
                acc[m] = [];
            acc[m].push(curr);
            return acc;
        }, {});
        return grouped;
    }
    static async getPermittedCollectionById(userId, collId, searchQuery) {
        const coll = await collectionMetadata_model_1.CollectionMetadata.findById(collId).lean();
        if (!coll)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Collection not found');
        // Layer 1: Collection access check (throwOnDeny = true — server enforces, never the client)
        const userCtx = await permission_service_1.PermissionService.getResolutionContext(userId);
        const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, coll.slug, true, userCtx);
        if (!resolved || !resolved.canRead) {
            throw new errors_1.AppError(403, 'COLLECTION_ACCESS_DENIED', 'You do not have permission to view this collection');
        }
        // Layer 2: Build field projection using resolved rules
        const { allowed, denied } = resolved.effectiveFields;
        const filter = { collectionId: collId };
        if (searchQuery) {
            const regex = { $regex: searchQuery, $options: 'i' };
            filter.$or = [
                { fieldName: regex },
                { displayName: regex },
                { aiDescription: regex },
                { manualDescription: regex },
                { tags: regex }
            ];
        }
        const fields = await fieldMetadata_model_1.FieldMetadata.find(filter).lean();
        // Filter field metadata to only permitted fields (Layer 2)
        const permittedFields = fields.filter(f => {
            if (denied.includes(f.fieldName))
                return false;
            if (allowed.length > 0 && !allowed.includes(f.fieldName))
                return false;
            return true;
        }).map(f => {
            const manual = f.manualDescription;
            const ai = f.aiDescription;
            let source = f.descriptionSource || 'none';
            // Self-healing: if source is 'none' but data exists, infer it
            if (source === 'none') {
                if (manual)
                    source = 'manual';
                else if (ai)
                    source = 'ai';
            }
            return {
                ...f,
                description: manual || ai || null,
                descriptionSource: source,
            };
        });
        const db = fieldMetadata_model_1.FieldMetadata.db.db;
        // Layer 3: Count only documents satisfying row filters
        const rowQuery = permission_service_1.PermissionService.buildMongoQuery(resolved);
        const estimatedRecords = db
            ? await db.collection(coll.slug).countDocuments(rowQuery).catch(() => 0)
            : 0;
        // Fetch up to 3 sample documents with field projection applied
        const sampleProjection = permission_service_1.PermissionService.buildMongoProjection(resolved);
        const samples = db
            ? await db.collection(coll.slug).find(rowQuery).project(sampleProjection).limit(3).toArray().catch(() => [])
            : [];
        return {
            ...coll,
            fields: permittedFields,
            estimatedRecords,
            samples,
            _rowFilter: Object.keys(rowQuery).length > 0 ? rowQuery : null
        };
    }
    static async getPermittedFieldById(userId, fieldId) {
        const field = await fieldMetadata_model_1.FieldMetadata.findById(fieldId).populate('collectionId').lean();
        if (!field || !field.collectionId)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Field not found');
        const collection = field.collectionId;
        // Layer 1: Collection access
        const userCtx = await permission_service_1.PermissionService.getResolutionContext(userId);
        const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, collection.slug, true, userCtx);
        if (!resolved || !resolved.canRead) {
            throw new errors_1.AppError(403, 'COLLECTION_ACCESS_DENIED', 'Access denied to parent collection');
        }
        // Layer 2: Explicit field-level assertion
        permission_service_1.PermissionService.assertFieldsAccessible([field.fieldName], resolved);
        const manual = field.manualDescription;
        const ai = field.aiDescription;
        let source = field.descriptionSource || 'none';
        if (source === 'none') {
            if (manual)
                source = 'manual';
            else if (ai)
                source = 'ai';
        }
        return {
            ...field,
            description: manual || ai || null,
            descriptionSource: source,
        };
    }
    /**
     * Generate a description for a single field using the real LLM.
     * Returns both the description text and the resolved source ('ai' | 'fallback').
     */
    static async generateDescription(fieldName, collectionName, fieldType, module) {
        return llm_service_1.LLMService.generateFieldDescription(fieldName, collectionName, fieldType, module);
    }
    static async getDictionary(userId) {
        const userCtx = await permission_service_1.PermissionService.getResolutionContext(userId);
        const collections = await collectionMetadata_model_1.CollectionMetadata.find().lean();
        const allFields = await fieldMetadata_model_1.FieldMetadata.find().lean();
        const dictionary = [];
        for (const coll of collections) {
            // Layer 1: Collection access
            const resolved = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, coll.slug, false, userCtx, coll);
            if (resolved && resolved.canRead) {
                const { allowed, denied } = resolved.effectiveFields;
                const collFields = allFields.filter(f => String(f.collectionId) === String(coll._id));
                // Layer 2: Only expose permitted field metadata in dictionary
                const permittedFields = collFields.filter(f => {
                    if (denied.includes(f.fieldName))
                        return false;
                    if (allowed.length > 0 && !allowed.includes(f.fieldName))
                        return false;
                    return true;
                }).map(f => ({
                    name: f.fieldName,
                    type: f.dataType || 'string',
                    description: f.manualDescription || f.aiDescription || ''
                }));
                dictionary.push({ _id: coll._id, name: coll.name, slug: coll.slug, fields: permittedFields });
            }
        }
        return dictionary;
    }
    static async deleteCollection(userId, collId) {
        const coll = await collectionMetadata_model_1.CollectionMetadata.findById(collId);
        if (!coll)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Collection not found');
        await sync_service_1.SyncService.onCollectionDeleted(coll.slug);
        await fieldMetadata_model_1.FieldMetadata.deleteMany({ collectionId: coll._id });
        await coll.deleteOne();
        await activity_service_1.ActivityService.logActivity(userId, 'DELETED_COLLECTION', coll.slug);
    }
    static async createField(userId, data) {
        const coll = await collectionMetadata_model_1.CollectionMetadata.findById(data.collectionId);
        if (!coll)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Collection not found');
        // Normalize: convert "" from UI to undefined for ObjectId fields to prevent CastError
        if (data.targetCollectionId === '')
            data.targetCollectionId = undefined;
        if (data.targetFieldId === '')
            data.targetFieldId = undefined;
        sync_service_1.SyncService.validateNotBothPkAndFk(data.isPrimaryKey, data.isForeignKey);
        if (data.isPrimaryKey) {
            await sync_service_1.SyncService.validatePrimaryKeyData(data.collectionId, data.fieldName);
        }
        if (data.isForeignKey) {
            if (!data.targetCollectionId || !data.targetFieldId) {
                throw new errors_1.AppError(400, 'FK_VALIDATION_FAILED', 'Foreign Key requires a target collection and target field');
            }
            await sync_service_1.SyncService.validateForeignKeyTarget(data.targetCollectionId, data.targetFieldId);
            const targetField = await fieldMetadata_model_1.FieldMetadata.findById(data.targetFieldId).lean();
            if (targetField) {
                await sync_service_1.SyncService.validateForeignKeyIntegrity(data.collectionId, data.fieldName, data.targetCollectionId, targetField.fieldName);
            }
        }
        const fieldData = {
            ...data,
            displayName: data.displayName || data.fieldName
                .replace(/_/g, ' ')
                .replace(/([a-z])([A-Z])/g, '$1 $2')
                .replace(/\b\w/g, (c) => c.toUpperCase()),
            descriptionSource: data.manualDescription && data.manualDescription.trim() !== '' ? 'manual' : 'none',
        };
        const field = await fieldMetadata_model_1.FieldMetadata.create(fieldData);
        if (field.isPrimaryKey) {
            await sync_service_1.SyncService.enforcePrimaryKeyUniqueness(field.collectionId, field._id);
        }
        if (field.isForeignKey && field.targetCollectionId && field.targetFieldId) {
            await sync_service_1.SyncService.syncFieldToRelationship(field);
        }
        try {
            const db = mongoose_1.default.connection.db;
            if (db) {
                await db.collection(coll.slug).updateMany({ [field.fieldName]: { $exists: false } }, { $set: { [field.fieldName]: null } });
            }
        }
        catch (err) {
            console.error(`[CatalogService] Failed to initialize field ${field.fieldName} with null:`, err);
        }
        await activity_service_1.ActivityService.logActivity(userId, 'CREATED_FIELD', field.fieldName);
        return {
            ...field.toObject(),
            description: field.manualDescription || field.aiDescription || null,
            descriptionSource: field.descriptionSource,
        };
    }
    static async updateField(userId, fieldId, data, userRole) {
        const field = await fieldMetadata_model_1.FieldMetadata.findById(fieldId);
        if (!field)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Field not found');
        // Normalize: convert "" from UI to undefined for ObjectId fields to prevent CastError
        if (data.targetCollectionId === '')
            data.targetCollectionId = undefined;
        if (data.targetFieldId === '')
            data.targetFieldId = undefined;
        const newIsPk = data.isPrimaryKey !== undefined ? data.isPrimaryKey : field.isPrimaryKey;
        const newIsFk = data.isForeignKey !== undefined ? data.isForeignKey : field.isForeignKey;
        sync_service_1.SyncService.validateNotBothPkAndFk(newIsPk, newIsFk);
        if (newIsPk && !field.isPrimaryKey) {
            await sync_service_1.SyncService.validatePrimaryKeyData(field.collectionId, field.fieldName);
        }
        if (newIsFk) {
            const effectiveTargetCollId = data.targetCollectionId || (field.targetCollectionId ? String(field.targetCollectionId) : undefined);
            const effectiveTargetFieldId = data.targetFieldId || (field.targetFieldId ? String(field.targetFieldId) : undefined);
            if (effectiveTargetCollId && effectiveTargetFieldId) {
                await sync_service_1.SyncService.validateForeignKeyTarget(effectiveTargetCollId, effectiveTargetFieldId);
                const targetField = await fieldMetadata_model_1.FieldMetadata.findById(effectiveTargetFieldId).lean();
                if (targetField) {
                    await sync_service_1.SyncService.validateForeignKeyIntegrity(field.collectionId, field.fieldName, effectiveTargetCollId, targetField.fieldName);
                }
            }
        }
        const hasDescriptionUpdate = data.description !== undefined || data.manualDescription !== undefined;
        if (hasDescriptionUpdate && !field.isCustom) {
            throw new errors_1.AppError(403, 'FORBIDDEN', 'Only Custom Extension Fields can have descriptions manually overridden');
        }
        if (data.description !== undefined) {
            data.manualDescription = data.description;
            delete data.description;
        }
        if (data.manualDescription !== undefined) {
            const isClearing = !data.manualDescription || data.manualDescription.trim() === '';
            data.descriptionSource = !isClearing ? 'manual' : (field.aiDescription ? 'ai' : 'none');
            if (isClearing)
                data.manualDescription = null;
        }
        const wasFk = field.isForeignKey;
        Object.assign(field, data);
        if (field.isPrimaryKey && data.isPrimaryKey === true) {
            await sync_service_1.SyncService.enforcePrimaryKeyUniqueness(field.collectionId, field._id);
        }
        if (data.isForeignKey === false) {
            field.targetCollectionId = undefined;
            field.targetFieldId = undefined;
            field.relationshipLabel = undefined;
            field.relationshipType = undefined;
        }
        await field.save();
        const isFkNow = field.isForeignKey;
        const hasTargetNow = !!field.targetCollectionId && !!field.targetFieldId;
        if (isFkNow && hasTargetNow) {
            await sync_service_1.SyncService.syncFieldToRelationship(field);
        }
        else if (wasFk && !isFkNow) {
            await sync_service_1.SyncService.removeRelationshipForField(field);
        }
        await activity_service_1.ActivityService.logActivity(userId, 'UPDATED_FIELD', field.fieldName);
        return {
            ...field.toObject(),
            description: field.manualDescription || field.aiDescription || null,
            descriptionSource: field.descriptionSource,
        };
    }
    static async deleteField(userId, fieldId) {
        const field = await fieldMetadata_model_1.FieldMetadata.findById(fieldId);
        if (!field)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Field not found');
        await sync_service_1.SyncService.onFieldDeleted(field);
        await field.deleteOne();
        await activity_service_1.ActivityService.logActivity(userId, 'DELETED_FIELD', field.fieldName);
    }
}
exports.CatalogService = CatalogService;
