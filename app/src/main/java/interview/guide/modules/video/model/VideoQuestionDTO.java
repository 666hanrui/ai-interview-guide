package interview.guide.modules.video.model;

import lombok.Builder;
import lombok.Data;

/**
 * 视频面试问题 DTO
 */
@Data
@Builder
public class VideoQuestionDTO {
    private Integer index;
    private String question;
    private String category;
    private String answer;
    private Integer score;
    private String feedback;
    private Integer voiceDuration;  // 语音时长（秒）
}
