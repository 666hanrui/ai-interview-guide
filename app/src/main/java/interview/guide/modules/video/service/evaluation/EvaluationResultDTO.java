package interview.guide.modules.video.service.evaluation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 多模态评估结果DTO
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EvaluationResultDTO {

    /** 综合评分 (0-100) */
    private Integer overallScore;

    /** 总体评语 */
    private String overallComment;

    /** 改进建议 */
    private List<String> improvementSuggestions;

    /** 各维度评估详情 */
    private List<DimensionEvaluation> dimensionEvaluations;

    /** 评估使用的模型 */
    private String modelUsed;

    /** 评估耗时(毫秒) */
    private Long evaluationTimeMs;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DimensionEvaluation {
        /** 维度名称 */
        private String dimension;

        /** 维度中文名 */
        private String dimensionName;

        /** 得分 (0-100) */
        private Integer score;

        /** 评语 */
        private String comment;

        /** 是否支持该维度 */
        private Boolean supported;
    }
}
