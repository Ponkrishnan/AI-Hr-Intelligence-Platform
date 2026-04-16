"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const health_route_1 = __importDefault(require("./health.route"));
const auth_route_1 = __importDefault(require("./auth.route"));
const access_route_1 = __importDefault(require("./access.route"));
const catalog_route_1 = __importDefault(require("./catalog.route"));
const dashboard_route_1 = __importDefault(require("./dashboard.route"));
const relationship_route_1 = __importDefault(require("./relationship.route"));
const metric_route_1 = __importDefault(require("./metric.route"));
const data_route_1 = __importDefault(require("./data.route"));
const router = (0, express_1.Router)();
// Mount V1 Domain Routes
router.use('/health', health_route_1.default);
router.use('/auth', auth_route_1.default);
router.use('/access', access_route_1.default);
router.use('/catalog', catalog_route_1.default);
router.use('/dashboard', dashboard_route_1.default);
router.use('/relationships', relationship_route_1.default);
router.use('/metrics', metric_route_1.default);
router.use('/data', data_route_1.default);
exports.default = router;
