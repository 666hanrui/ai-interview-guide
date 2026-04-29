package interview.guide.modules.voice.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * 讯飞语音配置属性
 */
@Data
@Configuration
@ConfigurationProperties(prefix = "xfyun")
public class XunfeiConfig {
    private String appId;
    private String accessKeyId;
    private String accessKeySecret;
    private String asrUrl;
    private String ttsUrl;
}
