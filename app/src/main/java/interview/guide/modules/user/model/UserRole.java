package interview.guide.modules.user.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * 用户角色枚举
 */
@Getter
@AllArgsConstructor
public enum UserRole {
    
    ADMIN("管理员"),
    USER("普通用户");
    
    private final String description;
}
