import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { contentRoutes } from './content.routes';
import { imageRoutes } from './image.routes';
import formRoutes from './form.routes';
import folderRoutes from './folder.routes';
import fragmentRoutes from './fragment.routes';
import approvalRoutes from './approval.routes';
import assignmentRoutes from './assignment.routes';
import integrationRoutes from './integration.routes';
import workflowRoutes from './workflow.routes';
import organizationRoutes from './organization.routes';
import userRoutes from './user.routes';
import auditRoutes from './audit.routes';
import aiRoutes from './ai.routes';
import systemRoutes from './system.routes';
import pluginRoutes from './plugin.routes';
import dataSourceRoutes from './data-source.routes';
import documentRoutes from './document.routes';
import docGenRoutes from './docgen.routes';
import featureRoutes from './feature.routes';
import contactRoutes from './contact.routes';
import formStylePresetRoutes from './form-style-preset.routes';


const v1Router = Router();

// Mount all v1 routes
v1Router.use('/auth', authRoutes);
v1Router.use('/content', contentRoutes);
v1Router.use('/images', imageRoutes);
v1Router.use('/forms', formRoutes);
v1Router.use('/folders', folderRoutes);
v1Router.use('/fragments', fragmentRoutes);
v1Router.use('/approvals', approvalRoutes);
v1Router.use('/assignments', assignmentRoutes);
v1Router.use('/integrations', integrationRoutes);
v1Router.use('/workflows', workflowRoutes);
v1Router.use('/organizations', organizationRoutes);
v1Router.use('/users', userRoutes);
v1Router.use('/audit-logs', auditRoutes);
v1Router.use('/ai', aiRoutes);
v1Router.use('/system', systemRoutes);
v1Router.use('/plugins', pluginRoutes);
v1Router.use('/data-sources', dataSourceRoutes);
v1Router.use('/documents', documentRoutes);
v1Router.use('/docgen', docGenRoutes);
v1Router.use('/features', featureRoutes);
v1Router.use('/contact', contactRoutes);
v1Router.use('/form-style-presets', formStylePresetRoutes);


export { v1Router };
