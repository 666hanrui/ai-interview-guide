package interview.guide.modules.video.model;

import lombok.Builder;
import lombok.Data;

/**
 * 追问结果 DTO
 */
@Data
@Builder
public class FollowUpResultDTO {
    private boolean hasFollowUp;
    private VideoQuestionDTO followUpQuestion;
}
