package interview.guide.modules.user;

import interview.guide.common.annotation.RequireAdmin;
import interview.guide.common.annotation.RequireLogin;
import interview.guide.common.result.Result;
import interview.guide.modules.user.model.*;
import interview.guide.modules.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 用户控制器
 */
@Slf4j
@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserController {
    
    private final UserService userService;
    
    /**
     * 用户注册（仅普通用户）
     */
    @PostMapping("/register")
    public Result<LoginResponse> register(@Valid @RequestBody RegisterRequest request) {
        LoginResponse response = userService.register(request);
        return Result.success(response);
    }
    
    /**
     * 用户登录
     */
    @PostMapping("/login")
    public Result<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResponse response = userService.login(request);
        return Result.success(response);
    }
    
    /**
     * 获取当前用户信息
     */
    @GetMapping("/info")
    @RequireLogin
    public Result<UserDTO> getCurrentUserInfo(@RequestAttribute Long userId) {
        UserDTO user = userService.getUserById(userId);
        return Result.success(user);
    }
    
    /**
     * 修改密码
     */
    @PutMapping("/password")
    @RequireLogin
    public Result<Void> changePassword(
            @RequestAttribute Long userId,
            @RequestBody Map<String, String> request) {
        String oldPassword = request.get("oldPassword");
        String newPassword = request.get("newPassword");
        userService.changePassword(userId, oldPassword, newPassword);
        return Result.success();
    }
    
    // ========== 管理员接口 ==========
    
    /**
     * 获取所有用户列表（管理员）
     */
    @GetMapping("/list")
    @RequireAdmin
    public Result<List<UserDTO>> getAllUsers() {
        List<UserDTO> users = userService.getAllUsers();
        return Result.success(users);
    }
    
    /**
     * 创建用户（管理员）
     */
    @PostMapping("/create")
    @RequireAdmin
    public Result<UserDTO> createUser(@Valid @RequestBody Map<String, Object> request) {
        RegisterRequest registerRequest = new RegisterRequest(
                (String) request.get("username"),
                (String) request.get("password"),
                (String) request.get("displayName"),
                (String) request.get("email")
        );
        
        String roleStr = (String) request.get("role");
        UserRole role = roleStr != null ? UserRole.valueOf(roleStr.toUpperCase()) : UserRole.USER;
        
        UserDTO user = userService.createUser(registerRequest, role);
        return Result.success(user);
    }
    
    /**
     * 更新用户信息（管理员）
     */
    @PutMapping("/{id}")
    @RequireAdmin
    public Result<UserDTO> updateUser(
            @PathVariable Long id,
            @RequestBody UpdateUserRequest request) {
        UserDTO user = userService.updateUser(id, request);
        return Result.success(user);
    }
    
    /**
     * 删除用户（管理员）
     */
    @DeleteMapping("/{id}")
    @RequireAdmin
    public Result<Void> deleteUser(
            @PathVariable Long id,
            @RequestAttribute Long userId) {
        userService.deleteUser(id, userId);
        return Result.success();
    }
    
    /**
     * 禁用用户（管理员）
     */
    @PutMapping("/{id}/disable")
    @RequireAdmin
    public Result<UserDTO> disableUser(
            @PathVariable Long id,
            @RequestAttribute Long userId) {
        UserDTO user = userService.toggleUserEnabled(id, false, userId);
        return Result.success(user);
    }
    
    /**
     * 启用用户（管理员）
     */
    @PutMapping("/{id}/enable")
    @RequireAdmin
    public Result<UserDTO> enableUser(
            @PathVariable Long id,
            @RequestAttribute Long userId) {
        UserDTO user = userService.toggleUserEnabled(id, true, userId);
        return Result.success(user);
    }
}
