import { request } from './request';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  displayName?: string;
  email?: string;
}

export interface UserDTO {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: 'ADMIN' | 'USER';
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface LoginResponse {
  token: string;
  user: UserDTO;
}

export interface UpdateUserRequest {
  displayName?: string;
  email?: string;
  role?: 'ADMIN' | 'USER';
  enabled?: boolean;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  displayName?: string;
  email?: string;
  role?: 'ADMIN' | 'USER';
}

export const userApi = {
  /**
   * 用户登录
   */
  login(data: LoginRequest): Promise<LoginResponse> {
    return request.post('/api/user/login', data);
  },

  /**
   * 用户注册
   */
  register(data: RegisterRequest): Promise<LoginResponse> {
    return request.post('/api/user/register', data);
  },

  /**
   * 获取当前用户信息
   */
  getCurrentUser(): Promise<UserDTO> {
    return request.get('/api/user/info');
  },

  /**
   * 修改密码
   */
  changePassword(oldPassword: string, newPassword: string): Promise<void> {
    return request.put('/api/user/password', { oldPassword, newPassword });
  },

  /**
   * 获取所有用户列表（管理员）
   */
  getAllUsers(): Promise<UserDTO[]> {
    return request.get('/api/user/list');
  },

  /**
   * 创建用户（管理员）
   */
  createUser(data: CreateUserRequest): Promise<UserDTO> {
    return request.post('/api/user/create', data);
  },

  /**
   * 更新用户信息（管理员）
   */
  updateUser(id: number, data: UpdateUserRequest): Promise<UserDTO> {
    return request.put(`/api/user/${id}`, data);
  },

  /**
   * 删除用户（管理员）
   */
  deleteUser(id: number): Promise<void> {
    return request.delete(`/api/user/${id}`);
  },

  /**
   * 禁用用户（管理员）
   */
  disableUser(id: number): Promise<UserDTO> {
    return request.put(`/api/user/${id}/disable`);
  },

  /**
   * 启用用户（管理员）
   */
  enableUser(id: number): Promise<UserDTO> {
    return request.put(`/api/user/${id}/enable`);
  },
};
