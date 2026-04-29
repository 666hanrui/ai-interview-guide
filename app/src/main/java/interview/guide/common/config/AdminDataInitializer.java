package interview.guide.common.config;

import interview.guide.infrastructure.file.FileStorageService;
import interview.guide.modules.user.model.UserEntity;
import interview.guide.modules.user.model.UserRole;
import interview.guide.modules.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * 初始化管理员账号和存储桶
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminDataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;

    @Override
    public void run(String... args) {
        // 初始化存储桶
        try {
            fileStorageService.ensureBucketExists();
            log.info("存储桶初始化完成");
        } catch (Exception e) {
            log.warn("存储桶初始化失败: {}", e.getMessage());
        }

        // 检查是否已存在管理员账号
        if (userRepository.findByUsername("admin").isPresent()) {
            log.info("管理员账号已存在，跳过初始化");
            return;
        }

        // 创建默认管理员账号
        UserEntity admin = new UserEntity();
        admin.setUsername("admin");
        admin.setPassword(passwordEncoder.encode("admin123"));
        admin.setDisplayName("系统管理员");
        admin.setEmail("admin@interview-guide.com");
        admin.setRole(UserRole.ADMIN);
        admin.setEnabled(true);

        userRepository.save(admin);
        log.info("初始化管理员账号成功 - 用户名: admin, 密码: admin123");
    }
}
