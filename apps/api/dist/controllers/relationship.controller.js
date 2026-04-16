"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.autoDetect = exports.deleteRelationship = exports.updateRelationship = exports.createRelationship = exports.getGraph = void 0;
const relationship_service_1 = require("../services/relationship.service");
const sync_service_1 = require("../services/sync.service");
const response_1 = require("../utils/response");
const getGraph = async (req, res, next) => {
    try {
        const graph = await relationship_service_1.RelationshipService.getPermittedGraph(req.user._id);
        (0, response_1.sendSuccess)(res, 200, graph);
    }
    catch (err) {
        next(err);
    }
};
exports.getGraph = getGraph;
const createRelationship = async (req, res, next) => {
    try {
        const edge = await relationship_service_1.RelationshipService.createRelationship(req.user._id, req.body);
        (0, response_1.sendSuccess)(res, 201, edge);
    }
    catch (err) {
        next(err);
    }
};
exports.createRelationship = createRelationship;
const updateRelationship = async (req, res, next) => {
    try {
        const edge = await relationship_service_1.RelationshipService.updateRelationship(req.user._id, req.params.id, req.body);
        (0, response_1.sendSuccess)(res, 200, edge);
    }
    catch (err) {
        next(err);
    }
};
exports.updateRelationship = updateRelationship;
const deleteRelationship = async (req, res, next) => {
    try {
        await relationship_service_1.RelationshipService.deleteRelationship(req.user._id, req.params.id);
        (0, response_1.sendSuccess)(res, 200, null, 'Deleted successfully');
    }
    catch (err) {
        next(err);
    }
};
exports.deleteRelationship = deleteRelationship;
const autoDetect = async (req, res, next) => {
    try {
        const detectedEdges = await relationship_service_1.RelationshipService.autoDetect(req.user._id);
        // Sync all auto-detected edges to catalog FK fields
        for (const edge of detectedEdges) {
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
                console.error('[RelationshipController] Sync to catalog failed on auto-detect:', syncErr);
            }
        }
        (0, response_1.sendSuccess)(res, 200, { detectedEdges });
    }
    catch (err) {
        next(err);
    }
};
exports.autoDetect = autoDetect;
