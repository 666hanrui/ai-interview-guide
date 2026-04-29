package interview.guide.modules.user.service;

import interview.guide.common.exception.BusinessException;
import interview.guide.common.exception.ErrorCode;
import interview.guide.common.util.JwtUtil;
import interview.guide.modules.user.model.*;
import interview.guide.modules.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 用户服务
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {
    
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    
    /**
     * 用户注册（仅普通用户）
     */
    @Transactional
    public LoginResponse register(RegisterRequest request) {
        // 检查用户名是否已存在
        if (userRepository.existsByUsername(request.username())) {
            throw new BusinessException(ErrorCode.USER_ALREADY_EXISTS);
        }
        
        // 创建用户实体
        UserEntity user = new UserEntity();
        user.setUsername(request.username());
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setDisplayName(request.displayName() != null ? request.displayName() : request.username());
        user.setEmail(request.email());
        user.setRole(UserRole.USER);
        user.setEnabled(true);
        
        user = userRepository.save(user);
        log.info("用户注册成功: {}", user.getUsername());
        
        // 生成Token
        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getRole().name());
        
        return new LoginResponse(token, toDTO(user));
    }
    
    /**
     * 用户登录
     */
    @Transactional
    public LoginResponse login(LoginRequest request) {
        // 查找用户
        UserEntity user = userRepository.findByUsername(request.username())
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_PASSWORD_ERROR));
        
        // 检查账号是否启用
        if (!user.getEnabled()) {
            throw new BusinessException(ErrorCode.USER_DISABLED);
        }
        
        // 验证密码
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BusinessException(ErrorCode.USER_PASSWORD_ERROR);
        }
        
        // 更新最后登录时间
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);
        
        log.info("用户登录成功: {}", user.getUsername());
        
        // 生成Token
        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getRole().name());
        
        return new LoginResponse(token, toDTO(user));
    }
    
    /**
     * 获取用户信息
     */
    public UserDTO getUserById(Long id) {
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        return toDTO(user);
    }
    
    /**
     * 获取所有用户（管理员使用）
     */
    public List<UserDTO> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::toDTO)
                .toList();
    }
    
    /**
     * 管理员创建用户
     */
    @Transactional
    public UserDTO createUser(RegisterRequest request, UserRole role) {
        // 检查用户名是否已存在
        if (userRepository.existsByUsername(request.username())) {
            throw new BusinessException(ErrorCode.USER_ALREADY_EXISTS);
        }
        
        // 创建用户实体
        UserEntity user = new UserEntity();
        user.setUsername(request.username());
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setDisplayName(request.displayName() != null ? request.displayName() : request.username());
        user.setEmail(request.email());
        user.setRole(role);
        user.setEnabled(true);
        
        user = userRepository.save(user);
        log.info("管理员创建用户成功: {}, 角色: {}", user.getUsername(), user.getRole());
        
        return toDTO(user);
    }
    
    /**
     * 更新用户信息（管理员使用）
     */
    @Transactional
    public UserDTO updateUser(Long id, UpdateUserRequest request) {
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        
        if (request.displayName() != null) {
            user.setDisplayName(request.displayName());
        }
        if (request.email() != null) {
            user.setEmail(request.email());
        }
        if (request.role() != null) {
            user.setRole(request.role());
        }
        if (request.enabled() != null) {
            user.setEnabled(request.enabled());
        }
        
        user = userRepository.save(user);
        log.info("更新用户信息: {}", user.getUsername());
        
        return toDTO(user);
    }
    
    /**
     * 删除用户（管理员使用）
     */
    @Transactional
    public void deleteUser(Long id, Long currentUserId) {
        if (id.equals(currentUserId)) {
            throw new BusinessException(ErrorCode.USER_CANNOT_DELETE_SELF);
        }
        
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        
        userRepository.delete(user);
        log.info("删除用户: {}", user.getUsername());
    }
    
    /**
     * 禁用/启用用户（管理员使用）
     */
    @Transactional
    public UserDTO toggleUserEnabled(Long id, Boolean enabled, Long currentUserId) {
        if (id.equals(currentUserId) && !enabled) {
            throw new BusinessException(ErrorCode.USER_CANNOT_DISABLE_SELF);
        }
        
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        
        user.setEnabled(enabled);
        user = userRepository.save(user);
        
        log.info("{}用户: {}", enabled ? "启用" : "禁用", user.getUsername());
        
        return toDTO(user);
    }
    
    /**
     * 修改密码
     */
    @Transactional
    public void changePassword(Long userId, String oldPassword, String newPassword) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        
        // 验证旧密码
        if (!passwordEncoder.matches(oldPassword, user.getPassword())) {
            throw new BusinessException(ErrorCode.USER_PASSWORD_ERROR);
        }
        
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        
        log.info("用户修改密码成功: {}", user.getUsername());
    }
    
    /**
     * 实体转DTO
     */
    private UserDTO toDTO(UserEntity user) {
        return new UserDTO(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getEmail(),
                user.getRole(),
                user.getEnabled(),
                user.getCreatedAt(),
                user.getUpdatedAt(),
                user.getLastLoginAt()
        );
    }
}
