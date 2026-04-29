package interview.guide.modules.user.model;

/**
 * 登录响应
 */
public record LoginResponse(
    String token,
    UserDTO user
) {}
