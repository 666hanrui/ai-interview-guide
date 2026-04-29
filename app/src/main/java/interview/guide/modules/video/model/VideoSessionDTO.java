package interview.guide.modules.video.model;

import lombok.Builder;
import lombok.Data;
import java.util.List;

/**
 * 视频面试会话 DTO
 */
@Data
@Builder
public class VideoSessionDTO {
    private String sessionId;
    private String resumeText;
    private Long resumeId;
    private Integer questionCount;
    private Integer currentQuestionIndex;
    private VideoSessionStatus status;
    private String direction;
    private String videoUrl;
    private Integer totalDuration;
    private List<VideoQuestionDTO> questions;
}
