package interview.guide.modules.user.model;

import jakarta.validation.constraints.Size;

/**
 * 更新用户请求（管理员使用）
 */
public record UpdateUserRequest(
    @Size(max = 100, message = "显示名称长度不能超过100")
    String displayName,
    
    @Size(max = 100, message = "邮箱长度不能超过100")
    String email,
    
    UserRole role,
    
    Boolean enabled
) {}
