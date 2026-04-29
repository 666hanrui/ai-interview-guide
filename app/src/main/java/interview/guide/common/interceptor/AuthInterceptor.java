package interview.guide.common.interceptor;

import com.fasterxml.jackson.databind.ObjectMapper;
import interview.guide.common.annotation.RequireAdmin;
import interview.guide.common.annotation.RequireLogin;
import interview.guide.common.exception.ErrorCode;
import interview.guide.common.result.Result;
import interview.guide.common.util.JwtUtil;
import interview.guide.modules.user.model.UserRole;
import interview.guide.modules.user.repository.UserRepository;
import interview.guide.modules.user.model.UserEntity;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;

/**
 * 认证拦截器
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AuthInterceptor implements HandlerInterceptor {
    
    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;
    
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        // 如果不是方法处理器，直接放行
        if (!(handler instanceof HandlerMethod handlerMethod)) {
            return true;
        }
        
        // 检查是否需要登录
        RequireLogin requireLogin = getAnnotation(handlerMethod, RequireLogin.class);
        RequireAdmin requireAdmin = getAnnotation(handlerMethod, RequireAdmin.class);
        
        // 如果不需要任何认证，直接放行
        if (requireLogin == null && requireAdmin == null) {
            return true;
        }
        
        // 获取Token
        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            sendError(response, ErrorCode.USER_TOKEN_MISSING);
            return false;
        }
        
        String token = authHeader.substring(7);
        
        // 验证Token
        if (!jwtUtil.validateToken(token)) {
            sendError(response, ErrorCode.USER_TOKEN_INVALID);
            return false;
        }
        
        // 获取用户信息
        Long userId = jwtUtil.getUserIdFromToken(token);
        String username = jwtUtil.getUsernameFromToken(token);
        String role = jwtUtil.getRoleFromToken(token);
        
        // 检查用户是否存在且启用
        UserEntity user = userRepository.findById(userId).orElse(null);
        if (user == null || !user.getEnabled()) {
            sendError(response, ErrorCode.USER_DISABLED);
            return false;
        }
        
        // 设置用户信息到请求属性
        request.setAttribute("userId", userId);
        request.setAttribute("username", username);
        request.setAttribute("userRole", role);
        
        // 检查管理员权限
        if (requireAdmin != null && !UserRole.ADMIN.name().equals(role)) {
            sendError(response, ErrorCode.USER_PERMISSION_DENIED);
            return false;
        }
        
        return true;
    }
    
    private <T extends java.lang.annotation.Annotation> T getAnnotation(HandlerMethod handlerMethod, Class<T> annotationClass) {
        // 先检查方法上的注解
        T annotation = handlerMethod.getMethodAnnotation(annotationClass);
        if (annotation != null) {
            return annotation;
        }
        // 再检查类上的注解
        return handlerMethod.getBeanType().getAnnotation(annotationClass);
    }
    
    private void sendError(HttpServletResponse response, ErrorCode errorCode) throws IOException {
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("application/json;charset=UTF-8");
        Result<?> result = Result.error(errorCode);
        response.getWriter().write(objectMapper.writeValueAsString(result));
    }
}
