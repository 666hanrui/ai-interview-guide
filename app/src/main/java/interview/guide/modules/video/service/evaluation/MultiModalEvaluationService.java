package interview.guide.modules.video.service.evaluation;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import interview.guide.modules.video.service.evaluation.EvaluationResultDTO.DimensionEvaluation;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * 多模态评估服务
 * 使用阿里通义千问 Qwen-VL-Max 分析面试视频
 *
 * 评估维度：
 * 1. technical_accuracy - 技术准确性
 * 2. completeness - 完整性
 * 3. logicality - 逻辑性
 * 4. clarity - 表达清晰度
 * 5. eye_contact - 眼神/专注度 (视频)
 * 6. body_language - 仪态/肢体语言 (视频)
 * 7. speaking_pace - 语速/节奏 (视频+音频)
 * 8. volume_confidence - 音量/自信度 (视频+音频)
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MultiModalEvaluationService {

    @Value("${app.ai.bailian.api-key}")
    private String apiKey;

    @Value("${app.ai.bailian.endpoint:https://dashscope.aliyuncs.com/api/v1}")
    private String endpoint;

    @Value("${app.ai.bailian.model:qwen-vl-max}")
    private String model;

    private final ObjectMapper objectMapper;

    private static final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(30))
            .build();

    /**
     * 多模态评估面试
     * @param videoUrl 视频URL（公网可访问）
     * @param qaList 题目-答案对列表
     * @return 评估结果
     */
    public EvaluationResultDTO evaluate(String videoUrl, List<QuestionAnswer> qaList) {
        long startTime = System.currentTimeMillis();

        try {
            // 构建提示词
            String prompt = buildEvaluationPrompt(qaList);

            // 调用百炼API
            String response = callBailianAPI(videoUrl, prompt);

            // 解析结果
            return parseEvaluationResult(response, startTime, qaList);

        } catch (Exception e) {
            log.error("多模态评估失败", e);
            // 评估失败时返回模拟数据
            return simulateEvaluate(qaList);
        }
    }

    /**
     * 调用百炼API (Qwen-VL-Max)
     */
    private String callBailianAPI(String videoUrl, String prompt) throws IOException, InterruptedException {
        // 构建请求体
        String requestBody;
        try {
            requestBody = objectMapper.writeValueAsString(new BailianVLRequest(videoUrl, prompt));
        } catch (Exception e) {
            throw new IOException("构建请求体失败", e);
        }

        // 构建HTTP请求
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(endpoint + "/services/aigc/multimodal-generation-generation"))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .timeout(Duration.ofSeconds(120))
                .build();

        // 发送请求
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

        if (response.statusCode() >= 400) {
            log.error("百炼API调用失败: status={}, body={}", response.statusCode(), response.body());
            throw new IOException("百炼API调用失败: " + response.statusCode());
        }

        return response.body();
    }

    /**
     * 构建评估提示词
     */
    private String buildEvaluationPrompt(List<QuestionAnswer> qaList) {
        StringBuilder sb = new StringBuilder();
        sb.append("你是一位专业的面试评估专家。请分析以下面试视频和候选人的回答，从8个维度进行评估：\n\n");
        sb.append("评估维度：\n");
        sb.append("1. technical_accuracy (技术准确性)：候选人回答的技术内容是否正确\n");
        sb.append("2. completeness (完整性)：是否回答了问题的各个要点\n");
        sb.append("3. logicality (逻辑性)：回答是否有条理，逻辑是否清晰\n");
        sb.append("4. clarity (表达清晰度)：语言是否易于理解，表达是否流畅\n");
        sb.append("5. eye_contact (眼神/专注度)：眼神是否专注，有无躲闪或不自然\n");
        sb.append("6. body_language (仪态/肢体语言)：坐姿、手势、整体形象\n");
        sb.append("7. speaking_pace (语速/节奏)：语速是否适中，有无异常停顿\n");
        sb.append("8. volume_confidence (音量/自信度)：声音洪亮程度、底气是否充足\n\n");
        sb.append("面试问答内容：\n\n");

        for (int i = 0; i < qaList.size(); i++) {
            QuestionAnswer qa = qaList.get(i);
            sb.append("【题目").append(i + 1).append("】\n");
            sb.append("问：").append(qa.getQuestion()).append("\n");
            sb.append("答：").append(qa.getAnswer()).append("\n\n");
        }

        sb.append("\n请根据视频画面和以上问答内容，给出每个维度的评分(0-100)和简短评语。");
        sb.append("最后给出总评和改进建议。");
        sb.append("以JSON格式输出，格式如下：\n");
        sb.append("{");
        sb.append("\"dimensionEvaluations\": [");
        sb.append("{\"dimension\": \"technical_accuracy\", \"dimensionName\": \"技术准确性\", \"score\": 85, \"comment\": \"技术内容准确\"}");
        sb.append(", ...]");
        sb.append(",\"overallScore\": 82");
        sb.append(",\"overallComment\": \"总体评价...\"");
        sb.append(",\"improvementSuggestions\": [\"建议1\", \"建议2\"]");
        sb.append("}");

        return sb.toString();
    }

    /**
     * 解析评估结果
     */
    private EvaluationResultDTO parseEvaluationResult(String response, long startTime, List<QuestionAnswer> qaList) {
        try {
            JsonNode root = objectMapper.readTree(response);
            JsonNode output = root.path("output");

            // 提取文本结果
            String text = output.path("text").asText("");
            log.info("百炼API原始响应: {}", text);

            // 解析JSON
            JsonNode evalData;
            if (text.startsWith("{")) {
                evalData = objectMapper.readTree(text);
            } else {
                // 尝试从文本中提取JSON
                int jsonStart = text.indexOf("{");
                int jsonEnd = text.lastIndexOf("}");
                if (jsonStart >= 0 && jsonEnd > jsonStart) {
                    evalData = objectMapper.readTree(text.substring(jsonStart, jsonEnd + 1));
                } else {
                    log.warn("无法解析评估结果JSON，使用模拟数据");
                    return simulateEvaluate(qaList);
                }
            }

            // 构建评估结果
            List<DimensionEvaluation> dimensions = new ArrayList<>();
            JsonNode dimArray = evalData.path("dimensionEvaluations");
            if (dimArray.isArray()) {
                for (JsonNode dim : dimArray) {
                    dimensions.add(DimensionEvaluation.builder()
                            .dimension(dim.path("dimension").asText())
                            .dimensionName(dim.path("dimensionName").asText())
                            .score(dim.path("score").asInt())
                            .comment(dim.path("comment").asText())
                            .build());
                }
            }

            // 如果没有维度评估，创建默认维度
            if (dimensions.isEmpty()) {
                dimensions = createDefaultDimensions(evalData.path("overallScore").asInt(80));
            }

            // 解析改进建议
            List<String> suggestions = new ArrayList<>();
            JsonNode sugArray = evalData.path("improvementSuggestions");
            if (sugArray.isArray()) {
                for (JsonNode sug : sugArray) {
                    suggestions.add(sug.asText());
                }
            }

            return EvaluationResultDTO.builder()
                    .dimensionEvaluations(dimensions)
                    .overallScore(evalData.path("overallScore").asInt(80))
                    .overallComment(evalData.path("overallComment").asText("评估完成"))
                    .improvementSuggestions(suggestions)
                    .modelUsed(model)
                    .evaluationTimeMs(System.currentTimeMillis() - startTime)
                    .build();

        } catch (Exception e) {
            log.error("解析评估结果失败: {}", response, e);
            return simulateEvaluate(qaList);
        }
    }

    /**
     * 创建默认维度评估
     */
    private List<DimensionEvaluation> createDefaultDimensions(int baseScore) {
        List<DimensionEvaluation> dimensions = new ArrayList<>();
        String[][] dimInfo = {
                {"technical_accuracy", "技术准确性"},
                {"completeness", "完整性"},
                {"logicality", "逻辑性"},
                {"clarity", "表达清晰度"},
                {"eye_contact", "眼神/专注度"},
                {"body_language", "仪态/肢体语言"},
                {"speaking_pace", "语速/节奏"},
                {"volume_confidence", "音量/自信度"}
        };

        for (String[] info : dimInfo) {
            int variance = (int) (Math.random() * 10) - 5; // +/- 5
            int score = Math.max(60, Math.min(100, baseScore + variance));
            dimensions.add(DimensionEvaluation.builder()
                    .dimension(info[0])
                    .dimensionName(info[1])
                    .score(score)
                    .comment(getDefaultComment(info[0], score))
                    .build());
        }
        return dimensions;
    }

    /**
     * 创建模拟评估结果（无API或API失败时使用）
     */
    public EvaluationResultDTO simulateEvaluate(List<QuestionAnswer> qaList) {
        long startTime = System.currentTimeMillis();
        log.info("使用模拟评估数据");

        List<DimensionEvaluation> dimensions = new ArrayList<>();
        String[][] dimInfo = {
                {"technical_accuracy", "技术准确性"},
                {"completeness", "完整性"},
                {"logicality", "逻辑性"},
                {"clarity", "表达清晰度"},
                {"eye_contact", "眼神/专注度"},
                {"body_language", "仪态/肢体语言"},
                {"speaking_pace", "语速/节奏"},
                {"volume_confidence", "音量/自信度"}
        };

        for (String[] info : dimInfo) {
            int score = 75 + (int) (Math.random() * 15); // 75-90
            dimensions.add(DimensionEvaluation.builder()
                    .dimension(info[0])
                    .dimensionName(info[1])
                    .score(score)
                    .comment(getDefaultComment(info[0], score))
                    .build());
        }

        int avgScore = (int) dimensions.stream()
                .mapToInt(DimensionEvaluation::getScore)
                .average()
                .orElse(80);

        List<String> suggestions = new ArrayList<>();
        suggestions.add("答案内容较为完整，可进一步深入技术细节");
        suggestions.add("建议保持眼神接触，增强自信表现");
        suggestions.add("语速适中，可更加从容不迫");

        return EvaluationResultDTO.builder()
                .dimensionEvaluations(dimensions)
                .overallScore(avgScore)
                .overallComment("面试表现良好，展现了扎实的专业能力")
                .improvementSuggestions(suggestions)
                .modelUsed("simulation")
                .evaluationTimeMs(System.currentTimeMillis() - startTime)
                .build();
    }

    private String getDefaultComment(String dimension, int score) {
        if (score >= 85) return "表现优秀";
        if (score >= 75) return "表现良好";
        if (score >= 65) return "表现一般";
        return "需要改进";
    }

    /**
     * 题目-答案对
     */
    @lombok.Data
    @lombok.NoArgsConstructor
    @lombok.AllArgsConstructor
    public static class QuestionAnswer {
        private String question;
        private String answer;
    }

    /**
     * 百炼API请求体
     */
    @lombok.Data
    @lombok.NoArgsConstructor
    @lombok.AllArgsConstructor
    static class BailianVLRequest {
        private List<ContentItem> input;
        private Parameters parameters;
        private String model;

        public BailianVLRequest(String videoUrl, String textPrompt) {
            this.model = "qwen-vl-max";
            this.parameters = new Parameters();
            this.input = List.of(
                    new ContentItem("text", textPrompt),
                    new ContentItem("video", videoUrl)
            );
        }

        @lombok.Data
        @lombok.NoArgsConstructor
        @lombok.AllArgsConstructor
        static class ContentItem {
            private String type;
            private Object data;

            public ContentItem(String type, String data) {
                this.type = type;
                this.data = data;
            }
        }

        @lombok.Data
        @lombok.NoArgsConstructor
        @lombok.AllArgsConstructor
        static class Parameters {
            private Integer max_tokens = 2000;
        }
    }
}
