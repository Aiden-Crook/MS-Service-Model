import { Request, Response } from 'express';
import { UserService } from '../services/user.service';
import { AuthenticatedRequest } from '../types/auth.types';

const userService = new UserService();

export class UserController {
  async getUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;
      const tenantId = req.tenantId;
      const tenantRole = req.tenantRole;

      if (!user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }

      const users = await userService.getUsers(user, tenantId, tenantRole);
      res.json({ success: true, data: users });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to fetch users' });
    }
  }

  async getUser(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;
      const tenantId = req.tenantId;
      const tenantRole = req.tenantRole;

      if (!user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      const foundUser = await userService.getUser(id, user, tenantId, tenantRole);
      res.json({ success: true, data: foundUser });
    } catch (error: any) {
      res.status(404).json({ success: false, error: error.message || 'User not found' });
    }
  }

  async updateUser(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      const updatedUser = await userService.updateUser(id, req.body, user);
      res.json({ success: true, data: updatedUser });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message || 'Failed to update user' });
    }
  }

  async createUser(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }

      const newUser = await userService.createUser(req.body, user);
      res.status(201).json({ success: true, data: newUser });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message || 'Failed to create user' });
    }
  }
}
