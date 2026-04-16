"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateFormula = exports.validateMetricId = exports.previewMetricId = exports.previewMetricBody = exports.deleteMetric = exports.updateMetric = exports.createMetric = exports.getMetrics = void 0;
const metric_service_1 = require("../services/metric.service");
const metricDefinition_model_1 = require("../models/metricDefinition.model");
const response_1 = require("../utils/response");
const errors_1 = require("../utils/errors");
const activity_service_1 = require("../services/activity.service");
const catalog_service_1 = require("../services/catalog.service");
const llm_service_1 = require("../services/llm.service");
const getMetrics = async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 50, 500);
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const skip = (page - 1) * limit;
        const metrics = await metricDefinition_model_1.MetricDefinition.find()
            .sort({ category: 1, name: 1 })
            .skip(skip)
            .limit(limit)
            .lean();
        // Metrics frontend explicitly relies on bare array right now, so we must return just the array to avoid breaking the UI for the moment until UI adjusts to pagination block
        (0, response_1.sendSuccess)(res, 200, metrics);
    }
    catch (err) {
        next(err);
    }
};
exports.getMetrics = getMetrics;
const createMetric = async (req, res, next) => {
    try {
        await metric_service_1.MetricService.validateSyntax(req.body.formula);
        const metric = await metricDefinition_model_1.MetricDefinition.create(req.body);
        await activity_service_1.ActivityService.logActivity(req.user._id, 'CREATED_METRIC', metric.name);
        (0, response_1.sendSuccess)(res, 201, metric);
    }
    catch (err) {
        next(err);
    }
};
exports.createMetric = createMetric;
const updateMetric = async (req, res, next) => {
    try {
        if (req.body.formula)
            await metric_service_1.MetricService.validateSyntax(req.body.formula);
        const metric = await metricDefinition_model_1.MetricDefinition.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
        if (!metric)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Metric not found');
        await activity_service_1.ActivityService.logActivity(req.user._id, 'UPDATED_METRIC', metric.name);
        (0, response_1.sendSuccess)(res, 200, metric);
    }
    catch (err) {
        next(err);
    }
};
exports.updateMetric = updateMetric;
const deleteMetric = async (req, res, next) => {
    try {
        const metric = await metricDefinition_model_1.MetricDefinition.findByIdAndDelete(req.params.id);
        if (!metric)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Metric not found');
        await activity_service_1.ActivityService.logActivity(req.user._id, 'DELETED_METRIC', req.params.id);
        (0, response_1.sendSuccess)(res, 200, null, 'Deleted successfully');
    }
    catch (err) {
        next(err);
    }
};
exports.deleteMetric = deleteMetric;
const previewMetricBody = async (req, res, next) => {
    try {
        const result = await metric_service_1.MetricService.previewFormula(req.body.formula, req.user._id);
        (0, response_1.sendSuccess)(res, 200, { result });
    }
    catch (err) {
        next(err);
    }
};
exports.previewMetricBody = previewMetricBody;
const previewMetricId = async (req, res, next) => {
    try {
        const metric = await metricDefinition_model_1.MetricDefinition.findById(req.params.id);
        if (!metric)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Metric not found');
        const result = await metric_service_1.MetricService.previewFormula(metric.formula, req.user._id);
        metric.lastComputedValue = result;
        metric.lastComputedAt = new Date();
        if (!metric.history)
            metric.history = [];
        metric.history.unshift({ value: result, timestamp: metric.lastComputedAt });
        if (metric.history.length > 5)
            metric.history.pop();
        await metric.save();
        await activity_service_1.ActivityService.logActivity(req.user._id, 'PREVIEWED_METRIC', metric.name);
        (0, response_1.sendSuccess)(res, 200, { result });
    }
    catch (err) {
        next(err);
    }
};
exports.previewMetricId = previewMetricId;
const validateMetricId = async (req, res, next) => {
    try {
        const metric = await metricDefinition_model_1.MetricDefinition.findById(req.params.id);
        if (!metric)
            throw new errors_1.AppError(404, 'NOT_FOUND', 'Metric not found');
        const tokens = await metric_service_1.MetricService.validateSyntax(metric.formula);
        (0, response_1.sendSuccess)(res, 200, { valid: true, extractedTokens: tokens });
    }
    catch (err) {
        next(err);
    }
};
exports.validateMetricId = validateMetricId;
const generateFormula = async (req, res, next) => {
    try {
        const { prompt } = req.body;
        // Fetch schema context (permission-aware) for the current user
        const schema = await catalog_service_1.CatalogService.getDictionary(req.user._id);
        if (!schema || schema.length === 0) {
            throw new errors_1.AppError(400, 'NO_SCHEMA', 'No collections available. Please ensure the data catalog has been synced.');
        }
        // Generate formula via LLM (with heuristic fallback)
        const { formula, source, error } = await llm_service_1.LLMService.generateMetricFormula(prompt, schema);
        // Validate the generated formula using existing validation logic
        let valid = true;
        let validationError = null;
        try {
            await metric_service_1.MetricService.validateSyntax(formula);
        }
        catch (err) {
            valid = false;
            validationError = err.message || 'Generated formula failed validation';
        }
        (0, response_1.sendSuccess)(res, 200, { formula, source, valid, validationError, debugError: error });
    }
    catch (err) {
        next(err);
    }
};
exports.generateFormula = generateFormula;
