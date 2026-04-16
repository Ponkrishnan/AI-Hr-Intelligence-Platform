"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bulkGenerateDescriptions = exports.generateFieldDescription = exports.deleteField = exports.updateField = exports.createField = exports.getFieldById = exports.deleteCollection = exports.updateCollection = exports.createCollection = exports.getCollectionById = exports.getDictionary = exports.getCollections = void 0;
const catalog_service_1 = require("../services/catalog.service");
const llm_service_1 = require("../services/llm.service");
const collectionMetadata_model_1 = require("../models/collectionMetadata.model");
const fieldMetadata_model_1 = require("../models/fieldMetadata.model");
const activity_service_1 = require("../services/activity.service");
const response_1 = require("../utils/response");
const errors_1 = require("../utils/errors");
// ─────────────────────────────────────────────────────────────
// Collections
// ─────────────────────────────────────────────────────────────
const getCollections = async (req, res, next) => {
    try {
        const grouped = await catalog_service_1.CatalogService.getPermittedCollections(req.user._id);
        (0, response_1.sendSuccess)(res, 200, grouped);
    }
    catch (err) {
        next(err);
    }
};
exports.getCollections = getCollections;
const getDictionary = async (req, res, next) => {
    try {
        const dictionary = await catalog_service_1.CatalogService.getDictionary(req.user._id);
        (0, response_1.sendSuccess)(res, 200, dictionary);
    }
    catch (err) {
        next(err);
    }
};
exports.getDictionary = getDictionary;
const getCollectionById = async (req, res, next) => {
    try {
        const data = await catalog_service_1.CatalogService.getPermittedCollectionById(req.user._id, req.params.id, req.query.search);
        (0, response_1.sendSuccess)(res, 200, data);
    }
    catch (err) {
        next(err);
    }
};
exports.getCollectionById = getCollectionById;
const createCollection = async (req, res, next) => {
    try {
        const coll = await collectionMetadata_model_1.CollectionMetadata.create(req.body);
        await activity_service_1.ActivityService.logActivity(req.user._id, 'CREATED_COLLECTION', coll.slug);
        (0, response_1.sendSuccess)(res, 201, coll);
    }
    catch (err) {
        next(err);
    }
};
exports.createCollection = createCollection;
const updateCollection = async (req, res, next) => {
    try {
        const coll = await collectionMetadata_model_1.CollectionMetadata.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
        if (!coll)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Collection not found');
        await activity_service_1.ActivityService.logActivity(req.user._id, 'UPDATED_COLLECTION', coll.slug);
        (0, response_1.sendSuccess)(res, 200, coll);
    }
    catch (err) {
        next(err);
    }
};
exports.updateCollection = updateCollection;
const deleteCollection = async (req, res, next) => {
    try {
        await catalog_service_1.CatalogService.deleteCollection(req.user._id, req.params.id);
        (0, response_1.sendSuccess)(res, 200, { message: 'Collection deleted' });
    }
    catch (err) {
        next(err);
    }
};
exports.deleteCollection = deleteCollection;
// ─────────────────────────────────────────────────────────────
// Fields
// ─────────────────────────────────────────────────────────────
const getFieldById = async (req, res, next) => {
    try {
        const field = await catalog_service_1.CatalogService.getPermittedFieldById(req.user._id, req.params.id);
        (0, response_1.sendSuccess)(res, 200, field);
    }
    catch (err) {
        next(err);
    }
};
exports.getFieldById = getFieldById;
/**
 * Create a new field and immediately auto-generate an LLM description.
 * Supports PK/FK configuration with bidirectional sync.
 */
const createField = async (req, res, next) => {
    try {
        const field = await catalog_service_1.CatalogService.createField(req.user._id, req.body);
        (0, response_1.sendSuccess)(res, 201, field);
    }
    catch (err) {
        next(err);
    }
};
exports.createField = createField;
/**
 * Update field metadata.
 * Handles PK/FK changes with bidirectional sync to Relationship Mapper.
 */
const updateField = async (req, res, next) => {
    try {
        const field = await catalog_service_1.CatalogService.updateField(req.user._id, req.params.id, req.body, req.user.role);
        (0, response_1.sendSuccess)(res, 200, field);
    }
    catch (err) {
        next(err);
    }
};
exports.updateField = updateField;
const deleteField = async (req, res, next) => {
    try {
        await catalog_service_1.CatalogService.deleteField(req.user._id, req.params.id);
        (0, response_1.sendSuccess)(res, 200, { message: 'Field deleted' });
    }
    catch (err) {
        next(err);
    }
};
exports.deleteField = deleteField;
// ─────────────────────────────────────────────────────────────
// LLM Description Generation
// ─────────────────────────────────────────────────────────────
/**
 * POST /catalog/fields/:id/generate-description
 * Re-generates the LLM description for a single field on demand.
 */
const generateFieldDescription = async (req, res, next) => {
    try {
        const field = await fieldMetadata_model_1.FieldMetadata.findById(req.params.id).populate('collectionId');
        if (!field || !field.collectionId)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Field not found');
        const collection = field.collectionId;
        const { description, source } = await llm_service_1.LLMService.generateFieldDescription(field.fieldName, collection.name, field.dataType, collection.module);
        field.aiDescription = description;
        if (!field.manualDescription) {
            field.descriptionSource = 'ai';
        }
        await field.save();
        await activity_service_1.ActivityService.logActivity(req.user._id, 'GENERATED_DESCRIPTION', field.fieldName);
        (0, response_1.sendSuccess)(res, 200, {
            description,
            source,
            descriptionSource: field.descriptionSource,
        });
    }
    catch (err) {
        next(err);
    }
};
exports.generateFieldDescription = generateFieldDescription;
/**
 * POST /catalog/fields/bulk-generate-descriptions
 * Backfills aiDescription for every field that doesn't have one yet.
 */
const bulkGenerateDescriptions = async (req, res, next) => {
    try {
        const fields = await fieldMetadata_model_1.FieldMetadata.find({
            $or: [
                { descriptionSource: 'none' },
                { descriptionSource: 'ai' },
                { descriptionSource: { $exists: false } }
            ],
            manualDescription: { $in: [null, ''] }
        })
            .populate('collectionId')
            .lean();
        if (fields.length === 0) {
            (0, response_1.sendSuccess)(res, 200, { updated: 0, total: 0, message: 'All fields already have manual overrides or are up to date.' });
            return;
        }
        let updated = 0;
        let failed = 0;
        const errors = [];
        for (const f of fields) {
            try {
                const collection = f.collectionId;
                if (!collection)
                    continue;
                const { description } = await llm_service_1.LLMService.generateFieldDescription(f.fieldName, collection.name, f.dataType, collection.module);
                const manual = f.manualDescription;
                await fieldMetadata_model_1.FieldMetadata.updateOne({ _id: f._id }, {
                    $set: {
                        aiDescription: description,
                        descriptionSource: manual ? 'manual' : 'ai',
                    },
                });
                updated++;
            }
            catch (e) {
                failed++;
                errors.push(`${f.fieldName}: ${e.message}`);
            }
        }
        await activity_service_1.ActivityService.logActivity(req.user._id, 'BULK_GENERATED_DESCRIPTIONS', `${updated} fields updated`);
        (0, response_1.sendSuccess)(res, 200, {
            total: fields.length,
            updated,
            failed,
            ...(errors.length > 0 ? { errors } : {}),
        });
    }
    catch (err) {
        next(err);
    }
};
exports.bulkGenerateDescriptions = bulkGenerateDescriptions;
