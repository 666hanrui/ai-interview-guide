package interview.guide.modules.user.model;

import java.time.LocalDateTime;

/**
 * 用户信息DTO
 */
public record UserDTO(
    Long id,
    String username,
    String displayName,
    String email,
    UserRole role,
    Boolean enabled,
    LocalDateTime createdAt,
    LocalDateTime updatedAt,
    LocalDateTime lastLoginAt
) {}
