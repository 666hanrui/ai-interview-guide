package interview.guide.modules.video.model;

import lombok.Builder;
import lombok.Data;
import java.util.List;

/**
 * 视频面试评估报告 DTO
 */
@Data
@Builder
public class VideoInterviewReportDTO {
    private String sessionId;
    private Integer totalScore;
    private String overallComment;
    private List<QuestionEvaluationDTO> questionEvaluations;
    private ScoreBreakdownDTO scoreBreakdown;

    /** 评估状态: pending=待评估, evaluating=评估中, completed=已完成 */
    private String evaluationStatus;

    /** 评估模型 */
    private String evaluationModel;

    /** 评估耗时 */
    private Long evaluationTimeMs;

    /** 8维度评估详情 */
    private List<DimensionScoreDTO> dimensionScores;

    /** 改进建议 */
    private String improvementSuggestions;

    @Data
    @Builder
    public static class QuestionEvaluationDTO {
        private Integer index;
        private String question;
        private String answer;
        private Integer score;
        private String feedback;
    }

    @Data
    @Builder
    public static class ScoreBreakdownDTO {
        private Integer technicalScore;
        private Integer communicationScore;
        private Integer projectScore;
        private Integer overallScore;
    }

    @Data
    @Builder
    public static class DimensionScoreDTO {
        /** 维度标识 */
        private String dimension;

        /** 维度中文名 */
        private String dimensionName;

        /** 得分 0-100 */
        private Integer score;

        /** 评语 */
        private String comment;
    }
}
