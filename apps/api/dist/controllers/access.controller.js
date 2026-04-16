"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteUser = exports.updateUserStatus = exports.updateUser = exports.createUser = exports.getUsers = exports.deleteCollectionPermission = exports.updateCollectionPermission = exports.getGroupPermissions = exports.updateGroupMembers = exports.deleteGroup = exports.updateGroup = exports.createGroup = exports.getGroups = void 0;
const user_model_1 = require("../models/user.model");
const userGroup_model_1 = require("../models/userGroup.model");
const response_1 = require("../utils/response");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
// Groups
const getGroups = async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 50, 500);
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const skip = (page - 1) * limit;
        const userGroups = await userGroup_model_1.UserGroup.find()
            .skip(skip)
            .limit(limit)
            .lean();
        const enrichedGroups = userGroups.map(g => {
            return {
                ...g,
                memberCount: g.members ? g.members.length : 0,
                userIds: g.members || []
            };
        });
        (0, response_1.sendSuccess)(res, 200, enrichedGroups);
    }
    catch (error) {
        next(error);
    }
};
exports.getGroups = getGroups;
const createGroup = async (req, res, next) => {
    try {
        const group = await userGroup_model_1.UserGroup.create(req.body);
        (0, response_1.sendSuccess)(res, 201, group);
    }
    catch (error) {
        next(error);
    }
};
exports.createGroup = createGroup;
const updateGroup = async (req, res, next) => {
    try {
        const group = await userGroup_model_1.UserGroup.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
        (0, response_1.sendSuccess)(res, 200, group);
    }
    catch (error) {
        next(error);
    }
};
exports.updateGroup = updateGroup;
const deleteGroup = async (req, res, next) => {
    try {
        await userGroup_model_1.UserGroup.findByIdAndDelete(req.params.id);
        // Synergize and yank the group from all respective members immediately
        await user_model_1.User.updateMany({ groupIds: req.params.id }, { $pull: { groupIds: req.params.id } });
        (0, response_1.sendSuccess)(res, 200, null, 'Deleted successfully');
    }
    catch (error) {
        next(error);
    }
};
exports.deleteGroup = deleteGroup;
const updateGroupMembers = async (req, res, next) => {
    try {
        const groupId = req.params.id;
        const { userIds } = req.body;
        // Pull this group from all users who currently have it
        await user_model_1.User.updateMany({ groupIds: groupId }, { $pull: { groupIds: groupId } });
        // Push this group to the newly assigned users
        if (userIds && userIds.length > 0) {
            await user_model_1.User.updateMany({ _id: { $in: userIds } }, { $addToSet: { groupIds: groupId } });
        }
        await userGroup_model_1.UserGroup.findByIdAndUpdate(groupId, { members: userIds });
        (0, response_1.sendSuccess)(res, 200, null, 'Members synced successfully');
    }
    catch (error) {
        next(error);
    }
};
exports.updateGroupMembers = updateGroupMembers;
// Permissions
const getGroupPermissions = async (req, res, next) => {
    try {
        const group = await userGroup_model_1.UserGroup.findById(req.params.id).lean();
        (0, response_1.sendSuccess)(res, 200, group?.permissions || []);
    }
    catch (error) {
        next(error);
    }
};
exports.getGroupPermissions = getGroupPermissions;
const updateCollectionPermission = async (req, res, next) => {
    try {
        const { id, collId } = req.params;
        const payload = { collectionId: collId, ...req.body };
        const group = await userGroup_model_1.UserGroup.findById(id);
        if (group) {
            const existingIdx = group.permissions.findIndex((p) => p.collectionId?.toString() === collId.toString());
            if (existingIdx >= 0)
                group.permissions[existingIdx] = payload;
            else
                group.permissions.push(payload);
            await group.save();
        }
        (0, response_1.sendSuccess)(res, 200, group);
    }
    catch (error) {
        next(error);
    }
};
exports.updateCollectionPermission = updateCollectionPermission;
const deleteCollectionPermission = async (req, res, next) => {
    try {
        const { id, collId } = req.params;
        const group = await userGroup_model_1.UserGroup.findById(id);
        if (group) {
            group.permissions = group.permissions.filter((p) => p.collectionId?.toString() !== collId.toString());
            await group.save();
        }
        (0, response_1.sendSuccess)(res, 200, null, 'Permission dropped successfully');
    }
    catch (error) {
        next(error);
    }
};
exports.deleteCollectionPermission = deleteCollectionPermission;
// Users
const getUsers = async (req, res, next) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 50, 500);
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const skip = (page - 1) * limit;
        const users = await user_model_1.User.find()
            .select('-passwordHash')
            .skip(skip)
            .limit(limit)
            .lean();
        const enrichedUsers = users.map(u => ({
            ...u,
            groupIds: u.groupIds || []
        }));
        (0, response_1.sendSuccess)(res, 200, enrichedUsers);
    }
    catch (error) {
        next(error);
    }
};
exports.getUsers = getUsers;
const createUser = async (req, res, next) => {
    try {
        const { email, password, role, name, groupIds } = req.body;
        const passwordHash = await bcryptjs_1.default.hash(password, 10);
        const user = await user_model_1.User.create({ email, name, passwordHash, role, groupIds: groupIds || [] });
        if (groupIds && groupIds.length > 0) {
            await userGroup_model_1.UserGroup.updateMany({ _id: { $in: groupIds } }, { $addToSet: { members: user._id } });
        }
        (0, response_1.sendSuccess)(res, 201, { id: user._id, email: user.email, name: user.name, role: user.role, groupIds: user.groupIds });
    }
    catch (error) {
        next(error);
    }
};
exports.createUser = createUser;
const updateUser = async (req, res, next) => {
    try {
        const { role, name, groupIds } = req.body;
        const updateData = {};
        if (role)
            updateData.role = role;
        if (name !== undefined)
            updateData.name = name;
        if (groupIds)
            updateData.groupIds = groupIds;
        const user = await user_model_1.User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-passwordHash').lean();
        if (groupIds) {
            await userGroup_model_1.UserGroup.updateMany({ members: req.params.id }, { $pull: { members: req.params.id } });
            if (groupIds.length > 0) {
                await userGroup_model_1.UserGroup.updateMany({ _id: { $in: groupIds } }, { $addToSet: { members: req.params.id } });
            }
        }
        (0, response_1.sendSuccess)(res, 200, user);
    }
    catch (error) {
        next(error);
    }
};
exports.updateUser = updateUser;
const updateUserStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const user = await user_model_1.User.findByIdAndUpdate(req.params.id, { status }, { new: true }).select('-passwordHash').lean();
        (0, response_1.sendSuccess)(res, 200, user, `User status updated to ${status}`);
    }
    catch (error) {
        next(error);
    }
};
exports.updateUserStatus = updateUserStatus;
const deleteUser = async (req, res, next) => {
    try {
        await user_model_1.User.findByIdAndDelete(req.params.id);
        await userGroup_model_1.UserGroup.updateMany({ members: req.params.id }, { $pull: { members: req.params.id } });
        (0, response_1.sendSuccess)(res, 200, null, 'User deleted successfully');
    }
    catch (error) {
        next(error);
    }
};
exports.deleteUser = deleteUser;
