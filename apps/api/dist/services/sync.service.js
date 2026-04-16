"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncService = void 0;
const fieldMetadata_model_1 = require("../models/fieldMetadata.model");
const relationship_model_1 = require("../models/relationship.model");
const collectionMetadata_model_1 = require("../models/collectionMetadata.model");
const errors_1 = require("../utils/errors");
/**
 * SyncService — bidirectional sync between Data Catalog (FieldMetadata) and
 * Relationship Mapper (Relationship collection).
 *
 * Direction A: Catalog → Relationship Mapper
 *   When a field's FK config changes, create/update/delete the matching Relationship.
 *
 * Direction B: Relationship Mapper → Catalog
 *   When a relationship is created/updated/deleted, update the source field's FK metadata.
 */
class SyncService {
    // ─────────────────────────────────────────────────────────────
    // Direction A: Catalog → Relationship Mapper
    // ─────────────────────────────────────────────────────────────
    /**
     * After a field is created or updated with FK configuration, ensure the
     * corresponding Relationship record exists and is up-to-date.
     */
    static async syncFieldToRelationship(field) {
        if (!field.isForeignKey || !field.targetCollectionId || !field.targetFieldId) {
            // FK was turned off or incomplete — remove any existing relationship
            await this.removeRelationshipForField(field);
            return;
        }
        // Resolve names from IDs
        const sourceColl = await collectionMetadata_model_1.CollectionMetadata.findById(field.collectionId).lean();
        const targetColl = await collectionMetadata_model_1.CollectionMetadata.findById(field.targetCollectionId).lean();
        const targetField = await fieldMetadata_model_1.FieldMetadata.findById(field.targetFieldId).lean();
        if (!sourceColl || !targetColl || !targetField) {
            console.warn('[SyncService] Cannot resolve collection/field names for FK sync');
            return;
        }
        const filter = {
            sourceCollectionId: sourceColl._id,
            sourceFieldId: field._id,
        };
        const relData = {
            sourceCollectionId: sourceColl._id,
            targetCollectionId: targetColl._id,
            sourceFieldId: field._id,
            targetFieldId: targetField._id,
            label: field.relationshipLabel || `${sourceColl.name}.${field.fieldName} → ${targetColl.name}.${targetField.fieldName}`,
            relationshipType: field.relationshipType || 'one-to-many',
            isAutoDetected: false,
        };
        // Upsert: if a relationship already exists for this source field, update it
        await relationship_model_1.Relationship.findOneAndUpdate(filter, relData, { upsert: true, new: true });
    }
    /**
     * Remove any Relationship record that was driven by this field's FK config.
     */
    static async removeRelationshipForField(field) {
        const sourceColl = await collectionMetadata_model_1.CollectionMetadata.findById(field.collectionId).lean();
        if (!sourceColl)
            return;
        await relationship_model_1.Relationship.deleteMany({
            sourceCollectionId: sourceColl._id,
            sourceFieldId: field._id,
        });
    }
    // ─────────────────────────────────────────────────────────────
    // Direction B: Relationship Mapper → Catalog
    // ─────────────────────────────────────────────────────────────
    /**
     * After a relationship is created or updated in the Relationship Mapper,
     * update the source field to reflect FK status and target metadata.
     */
    static async syncRelationshipToField(rel) {
        // Find source field
        const sourceField = await fieldMetadata_model_1.FieldMetadata.findById(rel.sourceFieldId);
        if (!sourceField)
            return;
        // Find target collection + field
        const targetColl = await collectionMetadata_model_1.CollectionMetadata.findById(rel.targetCollectionId).lean();
        if (!targetColl)
            return;
        const targetField = await fieldMetadata_model_1.FieldMetadata.findById(rel.targetFieldId).lean();
        // Update the source field with FK info
        sourceField.isForeignKey = true;
        sourceField.targetCollectionId = targetColl._id;
        sourceField.targetFieldId = targetField ? targetField._id : undefined;
        sourceField.relationshipLabel = rel.label;
        sourceField.relationshipType = rel.relationshipType;
        await sourceField.save();
    }
    /**
     * After a relationship is deleted in the Relationship Mapper,
     * check if the source field is still involved in any remaining relationship.
     * If not, clear its FK metadata.
     */
    static async syncRelationshipDeletion(rel) {
        // Check if any other relationships still reference this source field
        const remaining = await relationship_model_1.Relationship.countDocuments({
            sourceCollectionId: rel.sourceCollectionId,
            sourceFieldId: rel.sourceFieldId,
        });
        if (remaining > 0)
            return; // Still referenced — keep FK flag
        await fieldMetadata_model_1.FieldMetadata.updateOne({ _id: rel.sourceFieldId }, {
            $set: { isForeignKey: false },
            $unset: {
                targetCollectionId: '',
                targetFieldId: '',
                relationshipLabel: '',
                relationshipType: '',
            },
        });
    }
    // ─────────────────────────────────────────────────────────────
    // Cascade Operations
    // ─────────────────────────────────────────────────────────────
    /**
     * When a field is deleted, remove all relationships involving it as source.
     */
    static async onFieldDeleted(field) {
        // Delete relationships where this field is the source
        await relationship_model_1.Relationship.deleteMany({
            sourceFieldId: field._id,
        });
        // Also clean any relationships pointing TO this field
        await relationship_model_1.Relationship.deleteMany({
            targetFieldId: field._id,
        });
        // Clean FK flags on any other fields that targeted this field
        const otherFKFields = await fieldMetadata_model_1.FieldMetadata.find({ targetFieldId: field._id });
        for (const f of otherFKFields) {
            f.isForeignKey = false;
            f.targetCollectionId = undefined;
            f.targetFieldId = undefined;
            f.relationshipLabel = undefined;
            f.relationshipType = undefined;
            await f.save();
        }
    }
    /**
     * When a collection is deleted, cascade-delete all related relationships
     * and clean FK flags on fields in other collections that pointed to it.
     */
    static async onCollectionDeleted(collectionSlug) {
        const coll = await collectionMetadata_model_1.CollectionMetadata.findOne({ slug: collectionSlug }).lean();
        if (!coll)
            return;
        // Delete all relationships involving this collection
        await relationship_model_1.Relationship.deleteMany({
            $or: [
                { sourceCollectionId: coll._id },
                { targetCollectionId: coll._id },
            ],
        });
        // Clear FK metadata on any field targeting this collection
        await fieldMetadata_model_1.FieldMetadata.updateMany({ targetCollectionId: coll._id }, {
            $set: { isForeignKey: false },
            $unset: {
                targetCollectionId: '',
                targetFieldId: '',
                relationshipLabel: '',
                relationshipType: '',
            },
        });
    }
    // ─────────────────────────────────────────────────────────────
    // PK/FK Validation
    // ─────────────────────────────────────────────────────────────
    /**
     * Validate that the field's values in the actual MongoDB collection are unique.
     * If duplicates exist, the field cannot be designated as a Primary Key.
     */
    static async validatePrimaryKeyData(collectionId, fieldName) {
        const coll = await collectionMetadata_model_1.CollectionMetadata.findById(collectionId).lean();
        if (!coll)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Collection not found');
        const db = fieldMetadata_model_1.FieldMetadata.db.db;
        if (!db)
            return; // Skip if no direct DB access (e.g. in tests)
        try {
            // Use aggregation to find duplicate non-null values
            const duplicates = await db.collection(coll.slug).aggregate([
                { $match: { [fieldName]: { $ne: null, $exists: true } } },
                { $group: { _id: `$${fieldName}`, count: { $sum: 1 } } },
                { $match: { count: { $gt: 1 } } },
                { $limit: 5 },
            ]).toArray();
            if (duplicates.length > 0) {
                const examples = duplicates.map((d) => d._id).join(', ');
                throw new errors_1.AppError(400, 'PK_VALIDATION_FAILED', `Cannot mark '${fieldName}' as Primary Key: duplicate values found (e.g. ${examples}). A PK field must have unique values.`);
            }
        }
        catch (err) {
            if (err instanceof errors_1.AppError)
                throw err;
            console.warn('[SyncService] PK validation query failed:', err.message);
        }
    }
    /**
     * Validate that the FK target field exists and is marked as a Primary Key.
     */
    static async validateForeignKeyTarget(targetCollectionId, targetFieldId) {
        const targetColl = await collectionMetadata_model_1.CollectionMetadata.findById(targetCollectionId).lean();
        if (!targetColl) {
            throw new errors_1.AppError(400, 'FK_VALIDATION_FAILED', 'Target collection does not exist');
        }
        const targetField = await fieldMetadata_model_1.FieldMetadata.findById(targetFieldId).lean();
        if (!targetField) {
            throw new errors_1.AppError(400, 'FK_VALIDATION_FAILED', 'Target field does not exist');
        }
        if (String(targetField.collectionId) !== String(targetCollectionId)) {
            throw new errors_1.AppError(400, 'FK_VALIDATION_FAILED', 'Target field does not belong to the selected target collection');
        }
        if (!targetField.isPrimaryKey) {
            throw new errors_1.AppError(400, 'FK_VALIDATION_FAILED', `FK target field '${targetField.fieldName}' is not a Primary Key in '${targetColl.name}'. A Foreign Key must reference a Primary Key field.`);
        }
    }
    /**
     * Validate referential integrity: all non-null values in the source field
     * must exist in the target collection's PK field.
     */
    static async validateForeignKeyIntegrity(sourceCollectionId, fieldName, targetCollectionId, targetFieldName) {
        const sourceColl = await collectionMetadata_model_1.CollectionMetadata.findById(sourceCollectionId).lean();
        const targetColl = await collectionMetadata_model_1.CollectionMetadata.findById(targetCollectionId).lean();
        if (!sourceColl || !targetColl)
            return;
        const db = fieldMetadata_model_1.FieldMetadata.db.db;
        if (!db)
            return; // Skip if no direct DB access
        try {
            // Get distinct non-null values from source field
            const sourceValues = await db.collection(sourceColl.slug)
                .distinct(fieldName, { [fieldName]: { $ne: null, $exists: true } });
            if (sourceValues.length === 0)
                return; // No data to check
            // Get distinct values from target PK field
            const targetValues = await db.collection(targetColl.slug)
                .distinct(targetFieldName, { [targetFieldName]: { $ne: null, $exists: true } });
            const targetSet = new Set(targetValues.map(String));
            const orphaned = sourceValues.filter(v => !targetSet.has(String(v)));
            if (orphaned.length > 0) {
                const examples = orphaned.slice(0, 3).join(', ');
                throw new errors_1.AppError(400, 'FK_INTEGRITY_FAILED', `Referential integrity violation: ${orphaned.length} value(s) in '${fieldName}' do not exist in '${targetColl.name}.${targetFieldName}' (e.g. ${examples}).`);
            }
        }
        catch (err) {
            if (err instanceof errors_1.AppError)
                throw err;
            console.warn('[SyncService] FK integrity check failed:', err.message);
        }
    }
    // ─────────────────────────────────────────────────────────────
    // PK Uniqueness
    // ─────────────────────────────────────────────────────────────
    /**
     * Ensure only one primary key per collection.
     * Auto-unsets the old PK when a new one is designated.
     */
    static async enforcePrimaryKeyUniqueness(collectionId, newPkFieldId) {
        await fieldMetadata_model_1.FieldMetadata.updateMany({
            collectionId,
            isPrimaryKey: true,
            _id: { $ne: newPkFieldId },
        }, { $set: { isPrimaryKey: false } });
    }
    /**
     * Validate that a field is not simultaneously PK and FK.
     */
    static validateNotBothPkAndFk(isPrimaryKey, isForeignKey) {
        if (isPrimaryKey && isForeignKey) {
            throw new errors_1.AppError(400, 'VALIDATION_FAILED', 'A field cannot be both a Primary Key and a Foreign Key');
        }
    }
}
exports.SyncService = SyncService;
