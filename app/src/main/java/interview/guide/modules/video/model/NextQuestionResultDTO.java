package interview.guide.modules.video.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 下一题结果DTO
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NextQuestionResultDTO {
    /**
     * 面试是否已完成
     */
    private boolean completed;

    /**
     * 是否有下一题
     */
    private boolean hasNext;

    /**
     * 下一题内容（如果没有下一题则为null）
     */
    private VideoQuestionDTO nextQuestion;
}
