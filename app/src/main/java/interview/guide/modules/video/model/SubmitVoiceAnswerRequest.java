package interview.guide.modules.video.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 提交语音答案请求
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class SubmitVoiceAnswerRequest {
    private String sessionId;
    private Integer questionIndex;
    private String voiceText;      // ASR 转化的文字
    private Integer voiceDuration;  // 语音时长（秒）
}
