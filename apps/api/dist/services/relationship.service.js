"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RelationshipService = void 0;
const relationship_model_1 = require("../models/relationship.model");
const collectionMetadata_model_1 = require("../models/collectionMetadata.model");
const fieldMetadata_model_1 = require("../models/fieldMetadata.model");
const catalog_service_1 = require("./catalog.service");
const permission_service_1 = require("./permission.service");
const activity_service_1 = require("./activity.service");
const sync_service_1 = require("./sync.service");
const errors_1 = require("../utils/errors");
class RelationshipService {
    static async getPermittedGraph(userId) {
        const groupedCollections = await catalog_service_1.CatalogService.getPermittedCollections(userId);
        const accessibleCollections = Object.values(groupedCollections).flat();
        const accessibleIds = accessibleCollections.map(c => c._id);
        const slugMap = new Map();
        accessibleCollections.forEach(c => slugMap.set(c._id.toString(), c.slug));
        const rawEdges = await relationship_model_1.Relationship.find({
            sourceCollectionId: { $in: accessibleIds },
            targetCollectionId: { $in: accessibleIds }
        }).lean();
        const fields = await fieldMetadata_model_1.FieldMetadata.find({ collectionId: { $in: accessibleIds } }).lean();
        const fieldMap = new Map();
        fields.forEach(f => fieldMap.set(f._id.toString(), f.fieldName));
        const secureEdges = [];
        for (const edge of rawEdges) {
            const sourceSlug = slugMap.get(edge.sourceCollectionId.toString());
            const targetSlug = slugMap.get(edge.targetCollectionId.toString());
            if (!sourceSlug || !targetSlug)
                continue;
            const srcPerms = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, sourceSlug, false);
            const tgtPerms = await permission_service_1.PermissionService.resolveCollectionPermissions(userId, targetSlug, false);
            const sourceFieldName = fieldMap.get(edge.sourceFieldId.toString());
            const targetFieldName = fieldMap.get(edge.targetFieldId.toString());
            if (srcPerms && tgtPerms && sourceFieldName && targetFieldName) {
                const srcDenied = srcPerms.effectiveFields.denied.includes(sourceFieldName);
                const srcMissing = srcPerms.effectiveFields.allowed.length > 0 && !srcPerms.effectiveFields.allowed.includes(sourceFieldName);
                const tgtDenied = tgtPerms.effectiveFields.denied.includes(targetFieldName);
                const tgtMissing = tgtPerms.effectiveFields.allowed.length > 0 && !tgtPerms.effectiveFields.allowed.includes(targetFieldName);
                if (!srcDenied && !srcMissing && !tgtDenied && !tgtMissing) {
                    secureEdges.push({
                        ...edge,
                        sourceCollection: sourceSlug,
                        targetCollection: targetSlug,
                        sourceField: sourceFieldName,
                        targetField: targetFieldName
                    });
                }
            }
        }
        return {
            collections: accessibleCollections,
            relationships: secureEdges
        };
    }
    static async autoDetect(userId) {
        const collections = await collectionMetadata_model_1.CollectionMetadata.find().lean();
        const fields = await fieldMetadata_model_1.FieldMetadata.find().lean();
        const detectedEdges = [];
        for (const field of fields) {
            const sourceColl = collections.find(c => c._id.toString() === field.collectionId.toString());
            if (!sourceColl)
                continue;
            // Auto-identify fields that look like IDs and aren't already foreign keys
            if (!field.isPrimaryKey && field.fieldName.toLowerCase().endsWith('id') && !field.isForeignKey) {
                // e.g. employee_id → employee
                const baseName = field.fieldName.replace(/_id$/i, '').replace(/Id$/i, '');
                const potentialTargetSingular = baseName.toLowerCase();
                const targetColl = collections.find(c => c.slug.toLowerCase() === potentialTargetSingular + 's' ||
                    c.slug.toLowerCase() === potentialTargetSingular);
                if (targetColl && targetColl.slug !== sourceColl.slug) {
                    const pkField = fields.find(f => f.collectionId.toString() === targetColl._id.toString() && f.isPrimaryKey);
                    if (pkField) {
                        const exists = await relationship_model_1.Relationship.exists({
                            sourceCollectionId: sourceColl._id,
                            sourceFieldId: field._id
                        });
                        if (!exists) {
                            const edge = await relationship_model_1.Relationship.create({
                                sourceCollectionId: sourceColl._id,
                                targetCollectionId: targetColl._id,
                                sourceFieldId: field._id,
                                targetFieldId: pkField._id,
                                relationshipType: 'one-to-many',
                                isAutoDetected: true,
                                label: `${sourceColl.slug}.${field.fieldName} → ${targetColl.slug}.${pkField.fieldName}`
                            });
                            detectedEdges.push(edge);
                        }
                    }
                }
            }
        }
        await activity_service_1.ActivityService.logActivity(userId, 'AUTODETECT_GRAPH', `Found ${detectedEdges.length} edges`);
        return detectedEdges;
    }
    static async createRelationship(userId, data) {
        const { sourceCollectionId, targetCollectionId, sourceFieldId, targetFieldId } = data;
        const sColl = await collectionMetadata_model_1.CollectionMetadata.findById(sourceCollectionId).lean();
        const tColl = await collectionMetadata_model_1.CollectionMetadata.findById(targetCollectionId).lean();
        if (!sColl || !tColl) {
            throw new errors_1.AppError(400, 'VALIDATION_FAILED', 'Source or Target collection not found');
        }
        const sField = await fieldMetadata_model_1.FieldMetadata.findById(sourceFieldId).lean();
        const tField = await fieldMetadata_model_1.FieldMetadata.findById(targetFieldId).lean();
        if (!sField || !tField) {
            throw new errors_1.AppError(400, 'VALIDATION_FAILED', 'Source or Target field not found');
        }
        await sync_service_1.SyncService.validateForeignKeyTarget(String(tColl._id), String(tField._id));
        await sync_service_1.SyncService.validateForeignKeyIntegrity(sColl._id, sField.fieldName, tColl._id, tField.fieldName);
        const edge = await relationship_model_1.Relationship.create({ ...data, isAutoDetected: false });
        try {
            await sync_service_1.SyncService.syncRelationshipToField({
                sourceCollectionId: String(edge.sourceCollectionId),
                targetCollectionId: String(edge.targetCollectionId),
                sourceFieldId: String(edge.sourceFieldId),
                targetFieldId: String(edge.targetFieldId),
                label: edge.label,
                relationshipType: edge.relationshipType,
            });
        }
        catch (syncErr) {
            console.error('[RelationshipService] Sync to catalog failed on create:', syncErr);
        }
        await activity_service_1.ActivityService.logActivity(userId, 'CREATED_EDGE', `${edge.sourceCollectionId} to ${edge.targetCollectionId}`);
        return edge;
    }
    static async updateRelationship(userId, edgeId, data) {
        const { sourceCollectionId, targetCollectionId, sourceFieldId, targetFieldId } = data;
        const sColl = sourceCollectionId ? await collectionMetadata_model_1.CollectionMetadata.findById(sourceCollectionId).lean() : null;
        const tColl = targetCollectionId ? await collectionMetadata_model_1.CollectionMetadata.findById(targetCollectionId).lean() : null;
        if (sColl && tColl && sourceFieldId && targetFieldId) {
            const sField = await fieldMetadata_model_1.FieldMetadata.findById(sourceFieldId).lean();
            const tField = await fieldMetadata_model_1.FieldMetadata.findById(targetFieldId).lean();
            if (sField && tField) {
                await sync_service_1.SyncService.validateForeignKeyTarget(String(tColl._id), String(tField._id));
                await sync_service_1.SyncService.validateForeignKeyIntegrity(sColl._id, sField.fieldName, tColl._id, tField.fieldName);
            }
        }
        const edge = await relationship_model_1.Relationship.findByIdAndUpdate(edgeId, data, { new: true }).lean();
        if (!edge)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Relationship not found');
        try {
            await sync_service_1.SyncService.syncRelationshipToField({
                sourceCollectionId: String(edge.sourceCollectionId),
                targetCollectionId: String(edge.targetCollectionId),
                sourceFieldId: String(edge.sourceFieldId),
                targetFieldId: String(edge.targetFieldId),
                label: edge.label,
                relationshipType: edge.relationshipType,
            });
        }
        catch (syncErr) {
            console.error('[RelationshipService] Sync to catalog failed on update:', syncErr);
        }
        await activity_service_1.ActivityService.logActivity(userId, 'UPDATED_EDGE', edge._id.toString());
        return edge;
    }
    static async deleteRelationship(userId, edgeId) {
        const edge = await relationship_model_1.Relationship.findById(edgeId).lean();
        if (!edge)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Relationship not found');
        await relationship_model_1.Relationship.findByIdAndDelete(edgeId);
        try {
            await sync_service_1.SyncService.syncRelationshipDeletion({
                sourceCollectionId: String(edge.sourceCollectionId),
                sourceFieldId: String(edge.sourceFieldId),
            });
        }
        catch (syncErr) {
            console.error('[RelationshipService] Sync to catalog failed on delete:', syncErr);
        }
        await activity_service_1.ActivityService.logActivity(userId, 'DELETED_EDGE', edgeId);
    }
}
exports.RelationshipService = RelationshipService;
