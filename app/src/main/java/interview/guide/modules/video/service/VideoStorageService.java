package interview.guide.modules.video.service;

import interview.guide.infrastructure.file.FileStorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

/**
 * 视频存储服务
 * 处理面试视频录制的上传和存储
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VideoStorageService {

    private final FileStorageService fileStorageService;

    private static final String VIDEO_PREFIX = "video-interviews";

    /**
     * 上传面试视频
     *
     * @param file      视频文件
     * @param sessionId  面试会话ID
     * @return 视频存储URL
     */
    public String uploadVideo(MultipartFile file, String sessionId) {
        String originalFilename = file.getOriginalFilename();
        String safeFilename = sessionId + "_" + System.currentTimeMillis() + getVideoExtension(originalFilename);

        // 构建自定义的fileKey
        LocalDateTime now = LocalDateTime.now();
        String datePath = now.format(DateTimeFormatter.ofPattern("yyyy/MM/dd"));
        String fileKey = String.format("%s/%s/%s", VIDEO_PREFIX, datePath, safeFilename);

        try {
            // 使用 S3 直接上传
            var putRequest = software.amazon.awssdk.services.s3.model.PutObjectRequest.builder()
                    .bucket(getBucket())
                    .key(fileKey)
                    .contentType(file.getContentType() != null ? file.getContentType() : "video/webm")
                    .contentLength(file.getSize())
                    .build();

            fileStorageService.getS3Client().putObject(putRequest,
                    software.amazon.awssdk.core.sync.RequestBody.fromInputStream(
                            file.getInputStream(), file.getSize()));

            log.info("面试视频上传成功: sessionId={}, fileKey={}", sessionId, fileKey);
            return fileKey;

        } catch (Exception e) {
            log.error("上传面试视频失败: sessionId={}, error={}", sessionId, e.getMessage(), e);
            throw new RuntimeException("视频上传失败: " + e.getMessage());
        }
    }

    /**
     * 获取视频访问URL
     */
    public String getVideoUrl(String fileKey) {
        if (fileKey == null || fileKey.isEmpty()) {
            return null;
        }
        return fileStorageService.getFileUrl(fileKey);
    }

    /**
     * 删除视频
     */
    public void deleteVideo(String fileKey) {
        if (fileKey == null || fileKey.isEmpty()) {
            return;
        }
        fileStorageService.deleteFile(fileKey);
        log.info("面试视频已删除: fileKey={}", fileKey);
    }

    private String getBucket() {
        try {
            var field = fileStorageService.getClass().getDeclaredField("storageConfig");
            field.setAccessible(true);
            var config = field.get(fileStorageService);
            var getBucketMethod = config.getClass().getMethod("getBucket");
            return (String) getBucketMethod.invoke(config);
        } catch (Exception e) {
            log.warn("获取bucket配置失败，使用默认值: {}", e.getMessage());
            return "interview-guide";
        }
    }

    private String getVideoExtension(String filename) {
        if (filename == null || filename.isEmpty()) {
            return ".webm";
        }
        String lower = filename.toLowerCase();
        if (lower.endsWith(".mp4")) {
            return ".mp4";
        } else if (lower.endsWith(".webm")) {
            return ".webm";
        } else if (lower.endsWith(".mov")) {
            return ".mov";
        }
        return ".webm";
    }
}
