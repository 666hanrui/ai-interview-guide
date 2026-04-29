package interview.guide.modules.user.repository;

import interview.guide.modules.user.model.UserEntity;
import interview.guide.modules.user.model.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * 用户Repository
 */
@Repository
public interface UserRepository extends JpaRepository<UserEntity, Long> {
    
    /**
     * 根据用户名查找用户
     */
    Optional<UserEntity> findByUsername(String username);
    
    /**
     * 检查用户名是否存在
     */
    boolean existsByUsername(String username);
    
    /**
     * 根据角色查询用户列表
     */
    List<UserEntity> findByRole(UserRole role);
    
    /**
     * 根据启用状态查询用户列表
     */
    List<UserEntity> findByEnabled(Boolean enabled);
    
    /**
     * 根据角色和启用状态查询用户列表
     */
    List<UserEntity> findByRoleAndEnabled(UserRole role, Boolean enabled);
}
